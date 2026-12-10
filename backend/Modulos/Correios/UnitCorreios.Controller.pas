unit UnitCorreios.Controller;

interface

uses
  Horse,
  Horse.Commons,
  System.Classes,
  System.SysUtils,
  System.StrUtils,
  System.JSON,
  System.Math,
  System.DateUtils,
  System.SyncObjs,
  System.NetEncoding,
  System.Net.HttpClient,
  System.Net.URLClient;

type
  TCorreiosController = class
  private
    class var FTokenLock: TCriticalSection;
    class var FTokenCache: string;
    class var FTokenExpiraEm: TDateTime;
    class function GetEnvVar(const AName: string; const ADefault: string = ''): string;
    class function LimparDigitos(const AValor: string): string;
    class function ParseValorBR(const ATexto: string): Double;
    class function ObterTokenCWS(AForcarRenovacao: Boolean; out AErro: string): string;
    class function ConsultarPrecoServico(const AToken, ACoProduto, ACepOrigem, ACepDestino: string;
      APesoG, ACompCm, ALargCm, AAltCm: Integer; out AValor: Double; out AErro: string): Boolean;
    class function ConsultarPrazoServico(const AToken, ACoProduto, ACepOrigem, ACepDestino: string;
      out APrazoDias: Integer; out ADataPrevista: string): Boolean;
  public
    class constructor Create;
    class destructor Destroy;
    class procedure Router;
    class procedure ConsultarCep(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure CalcularCotacao(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure RastrearObjeto(Req: THorseRequest; Res: THorseResponse; Next: TProc);
  end;

implementation

uses
  UnitConnection.Model.Interfaces,
  UnitDatabase;

const
  CORREIOS_API_BASE = 'https://api.correios.com.br';
  DEFAULT_PESO_G = 300;
  DEFAULT_COMP_CM = 20;
  DEFAULT_LARG_CM = 15;
  DEFAULT_ALT_CM = 6;

{ TCorreiosController }

class constructor TCorreiosController.Create;
begin
  FTokenLock := TCriticalSection.Create;
  FTokenCache := '';
  FTokenExpiraEm := 0;
end;

class destructor TCorreiosController.Destroy;
begin
  FTokenLock.Free;
end;

class function TCorreiosController.GetEnvVar(const AName: string; const ADefault: string): string;
var
  EnvFile, Line, Key, Val: string;
  SL: TStringList;
  I, SepPos: Integer;
  Candidates: array[0..2] of string;
begin
  Result := GetEnvironmentVariable(AName).Trim;
  if not Result.IsEmpty then
    Exit;

  Candidates[0] := ExtractFilePath(ParamStr(0)) + '.env';
  Candidates[1] := ExpandFileName(ExtractFilePath(ParamStr(0)) + '..\..\.env');
  Candidates[2] := GetCurrentDir + PathDelim + '.env';

  for EnvFile in Candidates do
  begin
    if FileExists(EnvFile) then
    begin
      SL := TStringList.Create;
      try
        SL.LoadFromFile(EnvFile, TEncoding.UTF8);
        for I := 0 to SL.Count - 1 do
        begin
          Line := SL[I].Trim;
          if Line.IsEmpty or Line.StartsWith('#') then
            Continue;
          SepPos := Pos('=', Line);
          if SepPos > 1 then
          begin
            Key := Copy(Line, 1, SepPos - 1).Trim;
            if SameText(Key, AName) then
            begin
              Val := Copy(Line, SepPos + 1, Length(Line)).Trim;
              Val := Val.Trim(['"', '''']);
              if not Val.IsEmpty then
              begin
                Result := Val;
                Exit;
              end;
            end;
          end;
        end;
      finally
        SL.Free;
      end;
    end;
  end;

  Result := ADefault;
end;

class function TCorreiosController.LimparDigitos(const AValor: string): string;
var
  Ch: Char;
begin
  Result := '';
  for Ch in AValor do
    if (Ch >= '0') and (Ch <= '9') then
      Result := Result + Ch;
end;

class function TCorreiosController.ParseValorBR(const ATexto: string): Double;
var
  Clean: string;
  FS: TFormatSettings;
begin
  Clean := ATexto.Trim.Replace('R$', '').Replace(' ', '');
  // Se tiver virgula e ponto (ex: 1.234,56), remove ponto de milhar e troca virgula por ponto
  if (Pos(',', Clean) > 0) and (Pos('.', Clean) > 0) then
    Clean := Clean.Replace('.', '').Replace(',', '.')
  else if Pos(',', Clean) > 0 then
    Clean := Clean.Replace(',', '.');

  FS := TFormatSettings.Invariant;
  Result := StrToFloatDef(Clean, 0, FS);
end;

class function TCorreiosController.ObterTokenCWS(AForcarRenovacao: Boolean; out AErro: string): string;
var
  Usuario, CodigoAcesso, CartaoPostagem, BasicCred: string;
  Http: THTTPClient;
  Payload: TJSONObject;
  PostStream: TStringStream;
  Resp: IHTTPResponse;
  RespJson: TJSONObject;
  TokenStr, ExpiraStr: string;
begin
  Result := '';
  AErro := '';

  FTokenLock.Enter;
  try
    if (not AForcarRenovacao) and (not FTokenCache.IsEmpty) and (Now < FTokenExpiraEm) then
    begin
      Result := FTokenCache;
      Exit;
    end;
  finally
    FTokenLock.Leave;
  end;

  Usuario := LimparDigitos(GetEnvVar('CORREIOS_USUARIO', ''));
  if Usuario.IsEmpty then
    Usuario := GetEnvVar('CORREIOS_USUARIO', '');
  CodigoAcesso := GetEnvVar('CORREIOS_CODIGO_ACESSO', '');
  CartaoPostagem := LimparDigitos(GetEnvVar('CORREIOS_CARTAO_POSTAGEM', ''));

  if Usuario.IsEmpty or CodigoAcesso.IsEmpty or CartaoPostagem.IsEmpty then
  begin
    AErro := 'Credenciais CWS dos Correios não configuradas no servidor (CORREIOS_USUARIO, CORREIOS_CODIGO_ACESSO, CORREIOS_CARTAO_POSTAGEM).';
    Exit;
  end;

  BasicCred := TNetEncoding.Base64.Encode(Usuario + ':' + CodigoAcesso);
  BasicCred := BasicCred.Replace(#13, '').Replace(#10, '');

  Http := THTTPClient.Create;
  Payload := TJSONObject.Create;
  try
    Payload.AddPair('numero', CartaoPostagem);
    PostStream := TStringStream.Create(Payload.ToJSON, TEncoding.UTF8);
    try
      Http.ConnectionTimeout := 10000;
      Http.ResponseTimeout := 15000;
      Http.CustomHeaders['Authorization'] := 'Basic ' + BasicCred;
      Http.CustomHeaders['Accept'] := 'application/json';
      Http.ContentType := 'application/json';

      Resp := Http.Post(CORREIOS_API_BASE + '/token/v1/autentica/cartaopostagem', PostStream);
      if (Resp.StatusCode < 200) or (Resp.StatusCode >= 300) then
      begin
        AErro := Format('Falha ao autenticar na API CWS dos Correios (HTTP %d).', [Resp.StatusCode]);
        Exit;
      end;

      RespJson := TJSONObject.ParseJSONValue(Resp.ContentAsString(TEncoding.UTF8)) as TJSONObject;
      if not Assigned(RespJson) then
      begin
        AErro := 'Resposta JSON inválida na autenticação dos Correios.';
        Exit;
      end;

      try
        TokenStr := '';
        ExpiraStr := '';
        RespJson.TryGetValue<string>('token', TokenStr);
        RespJson.TryGetValue<string>('expiraEm', ExpiraStr);

        if TokenStr.IsEmpty then
        begin
          AErro := 'Token não retornado pela API CWS dos Correios.';
          Exit;
        end;

        FTokenLock.Enter;
        try
          FTokenCache := TokenStr;
          // Cache seguro por 12 horas (o token CWS geralmente dura 24h)
          FTokenExpiraEm := IncHour(Now, 12);
        finally
          FTokenLock.Leave;
        end;

        Result := TokenStr;
      finally
        RespJson.Free;
      end;
    finally
      PostStream.Free;
    end;
  finally
    Payload.Free;
    Http.Free;
  end;
end;

class function TCorreiosController.ConsultarPrecoServico(const AToken, ACoProduto, ACepOrigem, ACepDestino: string;
  APesoG, ACompCm, ALargCm, AAltCm: Integer; out AValor: Double; out AErro: string): Boolean;
var
  Http: THTTPClient;
  Url, ValorStr: string;
  Resp: IHTTPResponse;
  RespJson: TJSONObject;
begin
  Result := False;
  AValor := 0;
  AErro := '';

  Url := Format(
    '%s/preco/v1/nacional/%s?cepOrigem=%s&cepDestino=%s&psObjeto=%d&tpObjeto=2&comprimento=%d&largura=%d&altura=%d',
    [CORREIOS_API_BASE, ACoProduto, ACepOrigem, ACepDestino, APesoG, ACompCm, ALargCm, AAltCm]
  );

  Http := THTTPClient.Create;
  try
    Http.ConnectionTimeout := 10000;
    Http.ResponseTimeout := 15000;
    Http.CustomHeaders['Authorization'] := 'Bearer ' + AToken;
    Http.CustomHeaders['Accept'] := 'application/json';

    Resp := Http.Get(Url);
    if (Resp.StatusCode < 200) or (Resp.StatusCode >= 300) then
    begin
      AErro := Format('Serviço %s indisponível (HTTP %d).', [ACoProduto, Resp.StatusCode]);
      Exit;
    end;

    RespJson := TJSONObject.ParseJSONValue(Resp.ContentAsString(TEncoding.UTF8)) as TJSONObject;
    if not Assigned(RespJson) then
    begin
      AErro := 'Resposta de preço inválida dos Correios.';
      Exit;
    end;

    try
      ValorStr := '';
      if not RespJson.TryGetValue<string>('pcFinal', ValorStr) then
        RespJson.TryGetValue<string>('pcBase', ValorStr);

      AValor := ParseValorBR(ValorStr);
      if AValor <= 0 then
      begin
        RespJson.TryGetValue<string>('txErro', AErro);
        if AErro.IsEmpty then
          AErro := 'Não foi possível calcular o valor para este CEP.';
        Exit;
      end;

      Result := True;
    finally
      RespJson.Free;
    end;
  finally
    Http.Free;
  end;
end;

class function TCorreiosController.ConsultarPrazoServico(const AToken, ACoProduto, ACepOrigem, ACepDestino: string;
  out APrazoDias: Integer; out ADataPrevista: string): Boolean;
var
  Http: THTTPClient;
  Url: string;
  Resp: IHTTPResponse;
  RespJson: TJSONObject;
begin
  Result := False;
  APrazoDias := 0;
  ADataPrevista := '';

  Url := Format(
    '%s/prazo/v1/nacional/%s?cepOrigem=%s&cepDestino=%s',
    [CORREIOS_API_BASE, ACoProduto, ACepOrigem, ACepDestino]
  );

  Http := THTTPClient.Create;
  try
    Http.ConnectionTimeout := 10000;
    Http.ResponseTimeout := 15000;
    Http.CustomHeaders['Authorization'] := 'Bearer ' + AToken;
    Http.CustomHeaders['Accept'] := 'application/json';

    Resp := Http.Get(Url);
    if (Resp.StatusCode < 200) or (Resp.StatusCode >= 300) then
      Exit;

    RespJson := TJSONObject.ParseJSONValue(Resp.ContentAsString(TEncoding.UTF8)) as TJSONObject;
    if not Assigned(RespJson) then
      Exit;

    try
      RespJson.TryGetValue<Integer>('prazoEntrega', APrazoDias);
      RespJson.TryGetValue<string>('dataMaxima', ADataPrevista);
      Result := APrazoDias > 0;
    finally
      RespJson.Free;
    end;
  finally
    Http.Free;
  end;
end;

class procedure TCorreiosController.ConsultarCep(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  Cep, Token, ErroToken: string;
  Http: THTTPClient;
  Resp: IHTTPResponse;
  SrcJson, OutJson, ErrJson: TJSONObject;
  Logradouro, Bairro, Localidade, Uf, Fonte: string;
  ErroBool: Boolean;
begin
  Cep := LimparDigitos(Req.Params.Items['cep']);
  if Length(Cep) <> 8 then
  begin
    ErrJson := TJSONObject.Create;
    ErrJson.AddPair('error', 'CEP inválido. Informe 8 dígitos.');
    Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.BadRequest);
    Exit;
  end;

  Logradouro := '';
  Bairro := '';
  Localidade := '';
  Uf := '';
  Fonte := '';

  // 1. Tenta API CWS dos Correios se configurada
  Token := ObterTokenCWS(False, ErroToken);
  if not Token.IsEmpty then
  begin
    Http := THTTPClient.Create;
    try
      Http.ConnectionTimeout := 8000;
      Http.ResponseTimeout := 10000;
      Http.CustomHeaders['Authorization'] := 'Bearer ' + Token;
      Http.CustomHeaders['Accept'] := 'application/json';
      try
        Resp := Http.Get(CORREIOS_API_BASE + '/cep/v2/enderecos/' + Cep);
        if (Resp.StatusCode >= 200) and (Resp.StatusCode < 300) then
        begin
          SrcJson := TJSONObject.ParseJSONValue(Resp.ContentAsString(TEncoding.UTF8)) as TJSONObject;
          if Assigned(SrcJson) then
          try
            SrcJson.TryGetValue<string>('logradouro', Logradouro);
            SrcJson.TryGetValue<string>('bairro', Bairro);
            SrcJson.TryGetValue<string>('localidade', Localidade);
            SrcJson.TryGetValue<string>('uf', Uf);
            if not Localidade.IsEmpty then
              Fonte := 'correios_cws';
          finally
            SrcJson.Free;
          end;
        end;
      except
        // segue para fallback ViaCEP
      end;
    finally
      Http.Free;
    end;
  end;

  // 2. Fallback ViaCEP (garante autopreenchimento mesmo sem CWS configurado)
  if Fonte.IsEmpty then
  begin
    Http := THTTPClient.Create;
    try
      Http.ConnectionTimeout := 8000;
      Http.ResponseTimeout := 10000;
      Resp := Http.Get('https://viacep.com.br/ws/' + Cep + '/json/');
      if (Resp.StatusCode >= 200) and (Resp.StatusCode < 300) then
      begin
        SrcJson := TJSONObject.ParseJSONValue(Resp.ContentAsString(TEncoding.UTF8)) as TJSONObject;
        if Assigned(SrcJson) then
        try
          ErroBool := False;
          SrcJson.TryGetValue<Boolean>('erro', ErroBool);
          if not ErroBool then
          begin
            SrcJson.TryGetValue<string>('logradouro', Logradouro);
            SrcJson.TryGetValue<string>('bairro', Bairro);
            SrcJson.TryGetValue<string>('localidade', Localidade);
            SrcJson.TryGetValue<string>('uf', Uf);
            if not Localidade.IsEmpty then
              Fonte := 'viacep';
          end;
        finally
          SrcJson.Free;
        end;
      end;
    finally
      Http.Free;
    end;
  end;

  if Fonte.IsEmpty then
  begin
    ErrJson := TJSONObject.Create;
    ErrJson.AddPair('error', 'CEP não encontrado.');
    Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.NotFound);
    Exit;
  end;

  OutJson := TJSONObject.Create;
  OutJson.AddPair('cep', Cep);
  OutJson.AddPair('logradouro', Logradouro);
  OutJson.AddPair('bairro', Bairro);
  OutJson.AddPair('localidade', Localidade);
  OutJson.AddPair('uf', Uf);
  OutJson.AddPair('fonte', Fonte);
  Res.Send<TJSONObject>(OutJson).Status(THTTPStatus.OK);
end;

class procedure TCorreiosController.CalcularCotacao(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  BodyJson, ErrJson, OutJson, PacoteJson, OpcaoJson, ItemObj: TJSONObject;
  ItensArr, OpcoesArr: TJSONArray;
  CepOrigem, CepDestino, ServicosRaw, Token, ErroToken, ErroSvc: string;
  PesoTotalG, CompMaxCm, LargMaxCm, AltTotalCm: Integer;
  ItemPro, ItemQtd, ItemPeso, ItemComp, ItemLarg, ItemAlt, I: Integer;
  QryPro: iQuery;
  ServicosList: TArray<string>;
  ParServico, CoProduto, NomeServico, DataPrevista: string;
  SepPos, PrazoDias: Integer;
  ValorFrete: Double;
begin
  BodyJson := TJSONObject.ParseJSONValue(Req.Body) as TJSONObject;
  if not Assigned(BodyJson) then
  begin
    ErrJson := TJSONObject.Create;
    ErrJson.AddPair('error', 'Body JSON inválido.');
    Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.BadRequest);
    Exit;
  end;

  try
    CepDestino := '';
    BodyJson.TryGetValue<string>('cep_destino', CepDestino);
    CepDestino := LimparDigitos(CepDestino);

    if Length(CepDestino) <> 8 then
    begin
      ErrJson := TJSONObject.Create;
      ErrJson.AddPair('error', 'Informe um CEP de destino válido com 8 dígitos.');
      Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.BadRequest);
      Exit;
    end;

    CepOrigem := LimparDigitos(GetEnvVar('CORREIOS_CEP_ORIGEM', ''));
    if Length(CepOrigem) <> 8 then
    begin
      ErrJson := TJSONObject.Create;
      ErrJson.AddPair('error', 'CORREIOS_CEP_ORIGEM não configurado no servidor.');
      Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.ServiceUnavailable);
      Exit;
    end;

    Token := ObterTokenCWS(False, ErroToken);
    if Token.IsEmpty then
    begin
      ErrJson := TJSONObject.Create;
      ErrJson.AddPair('error', ErroToken);
      Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.ServiceUnavailable);
      Exit;
    end;

    // Calcula peso e dimensões agregadas do carrinho
    PesoTotalG := 0;
    CompMaxCm := 0;
    LargMaxCm := 0;
    AltTotalCm := 0;

    if BodyJson.TryGetValue<TJSONArray>('itens', ItensArr) and Assigned(ItensArr) and (ItensArr.Count > 0) then
    begin
      for I := 0 to ItensArr.Count - 1 do
      begin
        if not (ItensArr.Items[I] is TJSONObject) then
          Continue;
        ItemObj := ItensArr.Items[I] as TJSONObject;
        ItemPro := 0;
        ItemQtd := 1;
        ItemObj.TryGetValue<Integer>('pro', ItemPro);
        if ItemPro <= 0 then
          ItemObj.TryGetValue<Integer>('product_id', ItemPro);
        ItemObj.TryGetValue<Integer>('quantidade', ItemQtd);
        if ItemQtd <= 0 then
          ItemObj.TryGetValue<Integer>('quantity', ItemQtd);
        if ItemQtd <= 0 then
          ItemQtd := 1;

        ItemPeso := DEFAULT_PESO_G;
        ItemComp := DEFAULT_COMP_CM;
        ItemLarg := DEFAULT_LARG_CM;
        ItemAlt := DEFAULT_ALT_CM;

        if ItemPro > 0 then
        begin
          QryPro := TDatabase.Query;
          QryPro.Add('SELECT * FROM PRODUTOS WHERE PRO_CODIGO = :COD');
          QryPro.AddParam('COD', ItemPro);
          QryPro.Open;
          if not QryPro.DataSet.IsEmpty then
          begin
            if Assigned(QryPro.DataSet.FindField('PRO_PESO_G')) and
               (QryPro.DataSet.FieldByName('PRO_PESO_G').AsInteger > 0) then
              ItemPeso := QryPro.DataSet.FieldByName('PRO_PESO_G').AsInteger;
            if Assigned(QryPro.DataSet.FindField('PRO_COMPRIMENTO_CM')) and
               (QryPro.DataSet.FieldByName('PRO_COMPRIMENTO_CM').AsInteger > 0) then
              ItemComp := QryPro.DataSet.FieldByName('PRO_COMPRIMENTO_CM').AsInteger;
            if Assigned(QryPro.DataSet.FindField('PRO_LARGURA_CM')) and
               (QryPro.DataSet.FieldByName('PRO_LARGURA_CM').AsInteger > 0) then
              ItemLarg := QryPro.DataSet.FieldByName('PRO_LARGURA_CM').AsInteger;
            if Assigned(QryPro.DataSet.FindField('PRO_ALTURA_CM')) and
               (QryPro.DataSet.FieldByName('PRO_ALTURA_CM').AsInteger > 0) then
              ItemAlt := QryPro.DataSet.FieldByName('PRO_ALTURA_CM').AsInteger;
          end;
        end;

        PesoTotalG := PesoTotalG + (ItemPeso * ItemQtd);
        CompMaxCm := Max(CompMaxCm, ItemComp);
        LargMaxCm := Max(LargMaxCm, ItemLarg);
        AltTotalCm := AltTotalCm + (ItemAlt * ItemQtd);
      end;
    end;

    // Aplica mínimos e máximos aceitos pela API Preço dos Correios
    if PesoTotalG < 50 then PesoTotalG := DEFAULT_PESO_G;
    if PesoTotalG > 30000 then PesoTotalG := 30000;
    if CompMaxCm < 15 then CompMaxCm := 15;
    if CompMaxCm > 100 then CompMaxCm := 100;
    if LargMaxCm < 10 then LargMaxCm := 10;
    if LargMaxCm > 100 then LargMaxCm := 100;
    if AltTotalCm < 1 then AltTotalCm := DEFAULT_ALT_CM;
    if AltTotalCm > 100 then AltTotalCm := 100;
    // Soma das dimensões não pode ultrapassar 200 cm
    if (CompMaxCm + LargMaxCm + AltTotalCm) > 200 then
      AltTotalCm := Max(1, 200 - CompMaxCm - LargMaxCm);

    ServicosRaw := GetEnvVar('CORREIOS_SERVICOS', '03298:PAC,03220:SEDEX');
    ServicosList := ServicosRaw.Split([',']);

    OpcoesArr := TJSONArray.Create;
    for ParServico in ServicosList do
    begin
      SepPos := Pos(':', ParServico);
      if SepPos > 1 then
      begin
        CoProduto := LimparDigitos(Copy(ParServico, 1, SepPos - 1));
        NomeServico := Copy(ParServico, SepPos + 1, Length(ParServico)).Trim;
      end
      else
      begin
        CoProduto := LimparDigitos(ParServico);
        NomeServico := 'Correios ' + CoProduto;
      end;

      if CoProduto.IsEmpty then
        Continue;

      if ConsultarPrecoServico(Token, CoProduto, CepOrigem, CepDestino,
           PesoTotalG, CompMaxCm, LargMaxCm, AltTotalCm, ValorFrete, ErroSvc) then
      begin
        ConsultarPrazoServico(Token, CoProduto, CepOrigem, CepDestino, PrazoDias, DataPrevista);

        OpcaoJson := TJSONObject.Create;
        OpcaoJson.AddPair('codigo', CoProduto);
        OpcaoJson.AddPair('nome', NomeServico);
        OpcaoJson.AddPair('valor', TJSONNumber.Create(ValorFrete));
        OpcaoJson.AddPair('prazo_dias', TJSONNumber.Create(PrazoDias));
        OpcaoJson.AddPair('data_prevista', DataPrevista);
        OpcoesArr.AddElement(OpcaoJson);
      end;
    end;

    if OpcoesArr.Count = 0 then
    begin
      OpcoesArr.Free;
      ErrJson := TJSONObject.Create;
      ErrJson.AddPair('error', 'Não foi possível obter cotação dos Correios para este CEP no momento.');
      Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.BadGateway);
      Exit;
    end;

    PacoteJson := TJSONObject.Create;
    PacoteJson.AddPair('peso_g', TJSONNumber.Create(PesoTotalG));
    PacoteJson.AddPair('comprimento_cm', TJSONNumber.Create(CompMaxCm));
    PacoteJson.AddPair('largura_cm', TJSONNumber.Create(LargMaxCm));
    PacoteJson.AddPair('altura_cm', TJSONNumber.Create(AltTotalCm));

    OutJson := TJSONObject.Create;
    OutJson.AddPair('cep_origem', CepOrigem);
    OutJson.AddPair('cep_destino', CepDestino);
    OutJson.AddPair('pacote', PacoteJson);
    OutJson.AddPair('opcoes', OpcoesArr);
    Res.Send<TJSONObject>(OutJson).Status(THTTPStatus.OK);
  finally
    BodyJson.Free;
  end;
end;

class procedure TCorreiosController.RastrearObjeto(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  Codigo, Token, ErroToken, MsgObj, TipoPostal, DtPrevista: string;
  Http: THTTPClient;
  Resp: IHTTPResponse;
  SrcJson, ObjJson, EvJson, UnidJson, EndJson, UnidDestJson, EndDestJson, TipoPostalJson: TJSONObject;
  OutJson, OutEv, ErrJson: TJSONObject;
  ObjetosArr, EventosArr, OutEventosArr: TJSONArray;
  I: Integer;
  EvCodigo, EvTipo, EvDesc, EvDetalhe, EvDtHr, EvLocal, EvDestino, Cidade, Uf, NomeUnid: string;
  Entregue: Boolean;
  QryUpd: iQuery;
begin
  Codigo := Req.Params.Items['codigo'].Trim.ToUpper.Replace(' ', '');
  if (Length(Codigo) < 8) or (Length(Codigo) > 20) then
  begin
    ErrJson := TJSONObject.Create;
    ErrJson.AddPair('error', 'Código de rastreio inválido.');
    Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.BadRequest);
    Exit;
  end;

  Token := ObterTokenCWS(False, ErroToken);
  if Token.IsEmpty then
  begin
    ErrJson := TJSONObject.Create;
    ErrJson.AddPair('error', ErroToken);
    Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.ServiceUnavailable);
    Exit;
  end;

  Http := THTTPClient.Create;
  try
    Http.ConnectionTimeout := 10000;
    Http.ResponseTimeout := 15000;
    Http.CustomHeaders['Authorization'] := 'Bearer ' + Token;
    Http.CustomHeaders['Accept'] := 'application/json';

    Resp := Http.Get(CORREIOS_API_BASE + '/srorastro/v1/objetos/' + Codigo + '?resultado=T');
    if Resp.StatusCode = 401 then
    begin
      Token := ObterTokenCWS(True, ErroToken);
      if not Token.IsEmpty then
      begin
        Http.CustomHeaders['Authorization'] := 'Bearer ' + Token;
        Resp := Http.Get(CORREIOS_API_BASE + '/srorastro/v1/objetos/' + Codigo + '?resultado=T');
      end;
    end;

    if (Resp.StatusCode < 200) or (Resp.StatusCode >= 300) then
    begin
      ErrJson := TJSONObject.Create;
      ErrJson.AddPair('error', Format('Erro ao consultar SRO dos Correios (HTTP %d).', [Resp.StatusCode]));
      Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.BadGateway);
      Exit;
    end;

    SrcJson := TJSONObject.ParseJSONValue(Resp.ContentAsString(TEncoding.UTF8)) as TJSONObject;
    if not Assigned(SrcJson) then
    begin
      ErrJson := TJSONObject.Create;
      ErrJson.AddPair('error', 'Resposta JSON inválida da API SRO dos Correios.');
      Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.BadGateway);
      Exit;
    end;

    try
      MsgObj := '';
      TipoPostal := '';
      DtPrevista := '';
      Entregue := False;
      OutEventosArr := TJSONArray.Create;

      if SrcJson.TryGetValue<TJSONArray>('objetos', ObjetosArr) and Assigned(ObjetosArr) and (ObjetosArr.Count > 0) then
      begin
        if ObjetosArr.Items[0] is TJSONObject then
        begin
          ObjJson := ObjetosArr.Items[0] as TJSONObject;
          ObjJson.TryGetValue<string>('mensagem', MsgObj);
          ObjJson.TryGetValue<string>('dtPrevista', DtPrevista);

          if ObjJson.TryGetValue<TJSONObject>('tipoPostal', TipoPostalJson) and Assigned(TipoPostalJson) then
          begin
            if not TipoPostalJson.TryGetValue<string>('categoria', TipoPostal) then
              TipoPostalJson.TryGetValue<string>('descricao', TipoPostal);
          end;

          if ObjJson.TryGetValue<TJSONArray>('eventos', EventosArr) and Assigned(EventosArr) then
          begin
            for I := 0 to EventosArr.Count - 1 do
            begin
              if not (EventosArr.Items[I] is TJSONObject) then
                Continue;
              EvJson := EventosArr.Items[I] as TJSONObject;
              EvCodigo := '';
              EvTipo := '';
              EvDesc := '';
              EvDetalhe := '';
              EvDtHr := '';
              EvLocal := '';
              EvDestino := '';

              EvJson.TryGetValue<string>('codigo', EvCodigo);
              EvJson.TryGetValue<string>('tipo', EvTipo);
              EvJson.TryGetValue<string>('descricao', EvDesc);
              EvJson.TryGetValue<string>('detalhe', EvDetalhe);
              EvJson.TryGetValue<string>('dtHrCriado', EvDtHr);

              if EvJson.TryGetValue<TJSONObject>('unidade', UnidJson) and Assigned(UnidJson) then
              begin
                Cidade := '';
                Uf := '';
                NomeUnid := '';
                UnidJson.TryGetValue<string>('tipo', NomeUnid);
                if UnidJson.TryGetValue<TJSONObject>('endereco', EndJson) and Assigned(EndJson) then
                begin
                  EndJson.TryGetValue<string>('cidade', Cidade);
                  EndJson.TryGetValue<string>('uf', Uf);
                end;
                if (not Cidade.IsEmpty) and (not Uf.IsEmpty) then
                  EvLocal := Cidade + ' / ' + Uf
                else if not NomeUnid.IsEmpty then
                  EvLocal := NomeUnid;
              end;

              if EvJson.TryGetValue<TJSONObject>('unidadeDestino', UnidDestJson) and Assigned(UnidDestJson) then
              begin
                Cidade := '';
                Uf := '';
                if UnidDestJson.TryGetValue<TJSONObject>('endereco', EndDestJson) and Assigned(EndDestJson) then
                begin
                  EndDestJson.TryGetValue<string>('cidade', Cidade);
                  EndDestJson.TryGetValue<string>('uf', Uf);
                end;
                if (not Cidade.IsEmpty) and (not Uf.IsEmpty) then
                  EvDestino := Cidade + ' / ' + Uf;
              end;

              if (SameText(EvCodigo, 'BDE') or SameText(EvCodigo, 'BDI') or SameText(EvCodigo, 'BDR')) and
                 (Pos('entregue', EvDesc.ToLower) > 0) then
                Entregue := True;

              OutEv := TJSONObject.Create;
              OutEv.AddPair('codigo', EvCodigo);
              OutEv.AddPair('tipo', EvTipo);
              OutEv.AddPair('descricao', EvDesc);
              OutEv.AddPair('detalhe', EvDetalhe);
              OutEv.AddPair('data_hora', EvDtHr);
              OutEv.AddPair('local', EvLocal);
              OutEv.AddPair('destino', EvDestino);
              OutEventosArr.AddElement(OutEv);
            end;
          end;
        end;
      end;

      // Se os Correios confirmaram entrega, atualiza automaticamente pedido "Enviado" com este codigo de rastreio
      if Entregue then
      begin
        try
          QryUpd := TDatabase.Query;
          QryUpd.Add(
            'UPDATE PEDIDOS SET PED_ESTADO = ''Entregue'' ' +
            'WHERE UPPER(TRIM(COALESCE(PED_CODIGO_RASTREIO, ''''))) = :COD ' +
            '  AND UPPER(TRIM(COALESCE(PED_ESTADO, ''''))) = ''ENVIADO'''
          );
          QryUpd.AddParam('COD', Codigo);
          QryUpd.ExecSQL;
        except
          // nao interrompe a consulta de rastreio
        end;
      end;

      OutJson := TJSONObject.Create;
      OutJson.AddPair('codigo', Codigo);
      OutJson.AddPair('entregue', TJSONBool.Create(Entregue));
      OutJson.AddPair('tipo_postal', TipoPostal);
      OutJson.AddPair('dt_prevista', DtPrevista);
      OutJson.AddPair('mensagem', MsgObj);
      OutJson.AddPair('eventos', OutEventosArr);
      Res.Send<TJSONObject>(OutJson).Status(THTTPStatus.OK);
    finally
      SrcJson.Free;
    end;
  finally
    Http.Free;
  end;
end;

class procedure TCorreiosController.Router;
begin
  THorse
    .Group
      .Prefix('/v1/correios')
      .Get('/cep/:cep', ConsultarCep)
      .Post('/cotacao', CalcularCotacao)
      .Get('/rastro/:codigo', RastrearObjeto)
    .&End;
end;

end.
