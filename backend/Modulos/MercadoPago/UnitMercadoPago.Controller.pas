unit UnitMercadoPago.Controller;

interface

uses
  Horse,
  Horse.Commons,
  Horse.GBSwagger,
  System.Classes,
  System.SysUtils,
  System.JSON,
  System.Net.HttpClient,
  System.Net.URLClient;

type
  TMercadoPagoController = class
  private
    class function GetEnvVar(const AName: string; const ADefault: string = ''): string;
    class function GetAccessToken: string;
    class function ProcessarPagamento(const APaymentId: string; out AMensagem: string): Boolean;
    class procedure BaixarEstoquePedido(ACodPedido: Integer);
  public
    class procedure Router;
    class procedure CriarPreferencia(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure Webhook(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure ConsultarPagamento(Req: THorseRequest; Res: THorseResponse; Next: TProc);
  end;

implementation

uses
  UnitConnection.Model.Interfaces,
  UnitDatabase,
  UnitConstants;

{ TMercadoPagoController }

class function TMercadoPagoController.GetEnvVar(const AName: string; const ADefault: string): string;
var
  EnvFile, Line, Key, Val: string;
  SL: TStringList;
  I, SepPos: Integer;
  Candidates: array[0..2] of string;
begin
  Result := GetEnvironmentVariable(AName).Trim;
  if not Result.IsEmpty then
    Exit;

  // Fallback para arquivo .env local (pasta do executavel ou pasta backend)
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

class function TMercadoPagoController.GetAccessToken: string;
begin
  Result := GetEnvVar('MP_ACCESS_TOKEN', '');
end;

class procedure TMercadoPagoController.BaixarEstoquePedido(ACodPedido: Integer);
var
  QryItens: iQuery;
  QryUpdate: iQuery;
  CodPro: Integer;
  Qtd: Integer;
begin
  QryItens := TDatabase.Query;
  QryItens.Add('SELECT PE_PRO, PE_QUANTIDADE FROM PED_EST WHERE PE_PED = :PED');
  QryItens.AddParam('PED', ACodPedido);
  QryItens.Open;

  QryItens.DataSet.First;
  while not QryItens.DataSet.Eof do
  begin
    CodPro := QryItens.DataSet.FieldByName('PE_PRO').AsInteger;
    Qtd := Round(QryItens.DataSet.FieldByName('PE_QUANTIDADE').AsFloat);
    if (CodPro > 0) and (Qtd > 0) then
    begin
      QryUpdate := TDatabase.Query;
      QryUpdate.Add(
        'UPDATE PRODUTOS ' +
        'SET PRO_ESTOQUE = CASE ' +
        '  WHEN COALESCE(PRO_ESTOQUE, 0) - :QTD < 0 THEN 0 ' +
        '  ELSE COALESCE(PRO_ESTOQUE, 0) - :QTD ' +
        'END ' +
        'WHERE PRO_CODIGO = :PRO'
      );
      QryUpdate.AddParam('QTD', Qtd);
      QryUpdate.AddParam('PRO', CodPro);
      QryUpdate.ExecSQL;
    end;
    QryItens.DataSet.Next;
  end;
end;

class function TMercadoPagoController.ProcessarPagamento(const APaymentId: string; out AMensagem: string): Boolean;
var
  AccessToken: string;
  Http: THTTPClient;
  Resp: IHTTPResponse;
  PayJson: TJSONObject;
  MpStatus, ExtRef: string;
  CodPedido: Integer;
  VlrPago: Double;
  QryPed, QryUpd: iQuery;
  StatusAnteriorMP, NovoEstadoPedido: string;
begin
  Result := False;
  AMensagem := '';

  AccessToken := GetAccessToken;
  if AccessToken.IsEmpty then
  begin
    AMensagem := 'MP_ACCESS_TOKEN não configurado no servidor.';
    Exit;
  end;

  Http := THTTPClient.Create;
  try
    Http.CustomHeaders['Authorization'] := 'Bearer ' + AccessToken;
    Http.ContentType := 'application/json';

    Resp := Http.Get('https://api.mercadopago.com/v1/payments/' + APaymentId);
    if (Resp.StatusCode < 200) or (Resp.StatusCode >= 300) then
    begin
      AMensagem := Format('Erro ao consultar pagamento no Mercado Pago (HTTP %d).', [Resp.StatusCode]);
      Exit;
    end;

    PayJson := TJSONObject.ParseJSONValue(Resp.ContentAsString(TEncoding.UTF8)) as TJSONObject;
    if not Assigned(PayJson) then
    begin
      AMensagem := 'Resposta JSON inválida do Mercado Pago.';
      Exit;
    end;

    try
      MpStatus := '';
      ExtRef := '';
      VlrPago := 0;

      if Assigned(PayJson.GetValue('status')) then
        MpStatus := PayJson.GetValue('status').Value;
      if Assigned(PayJson.GetValue('external_reference')) then
        ExtRef := PayJson.GetValue('external_reference').Value;
      if Assigned(PayJson.GetValue('transaction_amount')) then
        PayJson.TryGetValue<Double>('transaction_amount', VlrPago);

      CodPedido := StrToIntDef(ExtRef, 0);
      if CodPedido <= 0 then
      begin
        AMensagem := 'external_reference inválido ou não encontrado no pagamento.';
        Exit;
      end;

      // Verifica status anterior no banco para garantir idempotência na baixa de estoque
      QryPed := TDatabase.Query;
      QryPed.Add('SELECT PED_CODIGO, PED_ESTADO, PED_MP_STATUS FROM PEDIDOS WHERE PED_CODIGO = :COD');
      QryPed.AddParam('COD', CodPedido);
      QryPed.Open;

      if QryPed.DataSet.IsEmpty then
      begin
        AMensagem := Format('Pedido %d não encontrado no banco.', [CodPedido]);
        Exit;
      end;

      StatusAnteriorMP := '';
      if Assigned(QryPed.DataSet.FindField('PED_MP_STATUS')) then
        StatusAnteriorMP := QryPed.DataSet.FieldByName('PED_MP_STATUS').AsString.ToLower.Trim;

      NovoEstadoPedido := QryPed.DataSet.FieldByName('PED_ESTADO').AsString;

      if SameText(MpStatus, 'approved') then
      begin
        if (NovoEstadoPedido.IsEmpty) or SameText(NovoEstadoPedido, 'Aguardando Pagamento') or SameText(NovoEstadoPedido, '0') then
          NovoEstadoPedido := 'Pago';
      end
      else if SameText(MpStatus, 'cancelled') or SameText(MpStatus, 'refunded') or SameText(MpStatus, 'charged_back') then
      begin
        NovoEstadoPedido := 'Cancelado';
      end;

      QryUpd := TDatabase.Query;
      QryUpd.Add(
        'UPDATE PEDIDOS SET ' +
        '  PED_ESTADO = :ESTADO, ' +
        '  PED_MP_PAYMENT_ID = :PAYID, ' +
        '  PED_MP_STATUS = :MPSTATUS, ' +
        '  PED_VLR_PAGO = CASE WHEN :MPSTATUS = ''approved'' THEN :VLR ELSE PED_VLR_PAGO END ' +
        'WHERE PED_CODIGO = :COD'
      );
      QryUpd.AddParam('ESTADO', NovoEstadoPedido);
      QryUpd.AddParam('PAYID', APaymentId);
      QryUpd.AddParam('MPSTATUS', MpStatus);
      QryUpd.AddParam('VLR', VlrPago);
      QryUpd.AddParam('COD', CodPedido);
      QryUpd.ExecSQL;

      // Baixa automática de estoque apenas na primeira aprovação (idempotente)
      if SameText(MpStatus, 'approved') and (not SameText(StatusAnteriorMP, 'approved')) then
        BaixarEstoquePedido(CodPedido);

      AMensagem := Format('Pedido %d atualizado para status MP "%s" (%s).', [CodPedido, MpStatus, NovoEstadoPedido]);
      Result := True;
    finally
      PayJson.Free;
    end;
  finally
    Http.Free;
  end;
end;

class procedure TMercadoPagoController.CriarPreferencia(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  BodyJson, PrefPayload, PayerObj, BackUrlsObj, MetadataObj, MpRespJson, OutJson: TJSONObject;
  ItemsArr: TJSONArray;
  ItemObj: TJSONObject;
  AccessToken, FrontendUrl, WebhookUrl, SandboxFlag: string;
  CodPedido: Integer;
  QryPed, QryItens, QryUpd: iQuery;
  NumeroPublico, CliNome, CliEmail: string;
  TaxaEntrega, ItemValor: Double;
  ItemQtd: Integer;
  ItemNome: string;
  Http: THTTPClient;
  PostStream: TStringStream;
  Resp: IHTTPResponse;
  PrefId, InitPoint, SandboxInitPoint, CheckoutUrl: string;
  ErrObj: TJSONObject;
begin
  AccessToken := GetAccessToken;
  if AccessToken.IsEmpty then
  begin
    ErrObj := TJSONObject.Create;
    ErrObj.AddPair('error', 'Variável de ambiente MP_ACCESS_TOKEN não configurada no servidor.');
    Res.Send<TJSONObject>(ErrObj).Status(THTTPStatus.InternalServerError);
    Exit;
  end;

  BodyJson := TJSONObject.ParseJSONValue(Req.Body) as TJSONObject;
  if not Assigned(BodyJson) then
  begin
    ErrObj := TJSONObject.Create;
    ErrObj.AddPair('error', 'Body JSON inválido.');
    Res.Send<TJSONObject>(ErrObj).Status(THTTPStatus.BadRequest);
    Exit;
  end;

  try
    CodPedido := 0;
    BodyJson.TryGetValue<Integer>('pedido_codigo', CodPedido);
    if CodPedido <= 0 then
      BodyJson.TryGetValue<Integer>('codigo', CodPedido);

    FrontendUrl := GetEnvVar('MP_FRONTEND_URL', '');
    if FrontendUrl.IsEmpty then
      BodyJson.TryGetValue<string>('frontend_url', FrontendUrl);
    if FrontendUrl.IsEmpty then
      FrontendUrl := 'http://localhost:5173';
    FrontendUrl := FrontendUrl.TrimRight(['/']);

    WebhookUrl := GetEnvVar('MP_WEBHOOK_URL', '');
    SandboxFlag := GetEnvVar('MP_SANDBOX', 'false').ToLower;

    if CodPedido <= 0 then
    begin
      ErrObj := TJSONObject.Create;
      ErrObj.AddPair('error', 'Informe pedido_codigo válido.');
      Res.Send<TJSONObject>(ErrObj).Status(THTTPStatus.BadRequest);
      Exit;
    end;

    // Carrega dados reais do pedido no Firebird
    QryPed := TDatabase.Query;
    QryPed.Add('SELECT * FROM PEDIDOS WHERE PED_CODIGO = :COD');
    QryPed.AddParam('COD', CodPedido);
    QryPed.Open;

    if QryPed.DataSet.IsEmpty then
    begin
      ErrObj := TJSONObject.Create;
      ErrObj.AddPair('error', Format('Pedido %d não encontrado.', [CodPedido]));
      Res.Send<TJSONObject>(ErrObj).Status(THTTPStatus.NotFound);
      Exit;
    end;

    CliNome := QryPed.DataSet.FieldByName('PED_CLI_NOME').AsString;
    TaxaEntrega := QryPed.DataSet.FieldByName('PED_TAXA_ENTREGA').AsFloat;

    CliEmail := '';
    if Assigned(QryPed.DataSet.FindField('PED_EMAIL')) then
      CliEmail := QryPed.DataSet.FieldByName('PED_EMAIL').AsString;

    NumeroPublico := Format('ORD-%0.6d', [CodPedido]);
    if Assigned(QryPed.DataSet.FindField('PED_NUMERO_PUBLICO')) and
       (not QryPed.DataSet.FieldByName('PED_NUMERO_PUBLICO').AsString.Trim.IsEmpty) then
      NumeroPublico := QryPed.DataSet.FieldByName('PED_NUMERO_PUBLICO').AsString;

    // Carrega itens reais de PED_EST
    QryItens := TDatabase.Query;
    QryItens.Add('SELECT PE_PRO, PE_NOME, PE_QUANTIDADE, PE_VALOR FROM PED_EST WHERE PE_PED = :PED ORDER BY PE_CODIGO');
    QryItens.AddParam('PED', CodPedido);
    QryItens.Open;

    PrefPayload := TJSONObject.Create;
    ItemsArr := TJSONArray.Create;
    try
      QryItens.DataSet.First;
      while not QryItens.DataSet.Eof do
      begin
        ItemNome := QryItens.DataSet.FieldByName('PE_NOME').AsString;
        if ItemNome.Trim.IsEmpty then
          ItemNome := 'Peça Artesanal Tânia Fabrícia';
        ItemQtd := Round(QryItens.DataSet.FieldByName('PE_QUANTIDADE').AsFloat);
        if ItemQtd <= 0 then
          ItemQtd := 1;
        ItemValor := QryItens.DataSet.FieldByName('PE_VALOR').AsFloat;

        ItemObj := TJSONObject.Create;
        ItemObj.AddPair('id', QryItens.DataSet.FieldByName('PE_PRO').AsString);
        ItemObj.AddPair('title', ItemNome);
        ItemObj.AddPair('quantity', TJSONNumber.Create(ItemQtd));
        ItemObj.AddPair('unit_price', TJSONNumber.Create(ItemValor));
        ItemObj.AddPair('currency_id', 'BRL');
        ItemsArr.AddElement(ItemObj);

        QryItens.DataSet.Next;
      end;

      if TaxaEntrega > 0 then
      begin
        ItemObj := TJSONObject.Create;
        ItemObj.AddPair('id', 'FRETE');
        ItemObj.AddPair('title', 'Frete / Entrega');
        ItemObj.AddPair('quantity', TJSONNumber.Create(1));
        ItemObj.AddPair('unit_price', TJSONNumber.Create(TaxaEntrega));
        ItemObj.AddPair('currency_id', 'BRL');
        ItemsArr.AddElement(ItemObj);
      end;

      if ItemsArr.Count = 0 then
      begin
        ErrObj := TJSONObject.Create;
        ErrObj.AddPair('error', 'Pedido não possui itens para gerar checkout.');
        Res.Send<TJSONObject>(ErrObj).Status(THTTPStatus.BadRequest);
        Exit;
      end;

      PrefPayload.AddPair('items', ItemsArr);

      PayerObj := TJSONObject.Create;
      if not CliNome.IsEmpty then
        PayerObj.AddPair('name', CliNome);
      if not CliEmail.IsEmpty then
        PayerObj.AddPair('email', CliEmail);
      PrefPayload.AddPair('payer', PayerObj);

      PrefPayload.AddPair('external_reference', IntToStr(CodPedido));
      PrefPayload.AddPair('statement_descriptor', 'TANIA FABRICIA');

      BackUrlsObj := TJSONObject.Create;
      BackUrlsObj.AddPair('success', Format('%s/pagamento/retorno?status=approved&pedido=%s', [FrontendUrl, NumeroPublico]));
      BackUrlsObj.AddPair('pending', Format('%s/pagamento/retorno?status=pending&pedido=%s', [FrontendUrl, NumeroPublico]));
      BackUrlsObj.AddPair('failure', Format('%s/pagamento/retorno?status=failure&pedido=%s', [FrontendUrl, NumeroPublico]));
      PrefPayload.AddPair('back_urls', BackUrlsObj);

      // Mercado Pago aceita auto_return apenas quando back_urls.success usa HTTPS
      if FrontendUrl.ToLower.StartsWith('https://') then
        PrefPayload.AddPair('auto_return', 'approved');

      if WebhookUrl.ToLower.StartsWith('https://') then
        PrefPayload.AddPair('notification_url', WebhookUrl);

      MetadataObj := TJSONObject.Create;
      MetadataObj.AddPair('numero_publico', NumeroPublico);
      MetadataObj.AddPair('pedido_codigo', TJSONNumber.Create(CodPedido));
      PrefPayload.AddPair('metadata', MetadataObj);

      Http := THTTPClient.Create;
      PostStream := TStringStream.Create(PrefPayload.ToJSON, TEncoding.UTF8);
      try
        Http.CustomHeaders['Authorization'] := 'Bearer ' + AccessToken;
        Http.ContentType := 'application/json';

        Resp := Http.Post('https://api.mercadopago.com/checkout/preferences', PostStream);
        if (Resp.StatusCode < 200) or (Resp.StatusCode >= 300) then
        begin
          ErrObj := TJSONObject.Create;
          ErrObj.AddPair('error', Format('Mercado Pago retornou HTTP %d', [Resp.StatusCode]));
          ErrObj.AddPair('details', Resp.ContentAsString(TEncoding.UTF8));
          Res.Send<TJSONObject>(ErrObj).Status(THTTPStatus.BadGateway);
          Exit;
        end;

        MpRespJson := TJSONObject.ParseJSONValue(Resp.ContentAsString(TEncoding.UTF8)) as TJSONObject;
        if not Assigned(MpRespJson) then
        begin
          ErrObj := TJSONObject.Create;
          ErrObj.AddPair('error', 'Resposta inválida da API do Mercado Pago.');
          Res.Send<TJSONObject>(ErrObj).Status(THTTPStatus.BadGateway);
          Exit;
        end;

        try
          PrefId := '';
          InitPoint := '';
          SandboxInitPoint := '';
          MpRespJson.TryGetValue<string>('id', PrefId);
          MpRespJson.TryGetValue<string>('init_point', InitPoint);
          MpRespJson.TryGetValue<string>('sandbox_init_point', SandboxInitPoint);

          if (SandboxFlag = 'true') or (SandboxFlag = '1') then
            CheckoutUrl := SandboxInitPoint
          else
            CheckoutUrl := InitPoint;
          if CheckoutUrl.IsEmpty then
            CheckoutUrl := InitPoint;

          // Persiste preference_id no pedido
          QryUpd := TDatabase.Query;
          QryUpd.Add(
            'UPDATE PEDIDOS SET ' +
            '  PED_MP_PREFERENCE_ID = :PREF, ' +
            '  PED_MP_STATUS = ''pending'' ' +
            'WHERE PED_CODIGO = :COD'
          );
          QryUpd.AddParam('PREF', PrefId);
          QryUpd.AddParam('COD', CodPedido);
          QryUpd.ExecSQL;

          OutJson := TJSONObject.Create;
          OutJson.AddPair('preference_id', PrefId);
          OutJson.AddPair('init_point', InitPoint);
          OutJson.AddPair('sandbox_init_point', SandboxInitPoint);
          OutJson.AddPair('checkout_url', CheckoutUrl);
          OutJson.AddPair('pedido_codigo', TJSONNumber.Create(CodPedido));
          OutJson.AddPair('numero_publico', NumeroPublico);
          Res.Send<TJSONObject>(OutJson).Status(THTTPStatus.OK);
        finally
          MpRespJson.Free;
        end;
      finally
        PostStream.Free;
        Http.Free;
      end;
    finally
      PrefPayload.Free;
    end;
  finally
    BodyJson.Free;
  end;
end;

class procedure TMercadoPagoController.Webhook(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  BodyJson, DataObj, RespJson: TJSONObject;
  Topic, PaymentId, Msg: string;
  Processado: Boolean;
begin
  Topic := '';
  PaymentId := '';

  if Req.Query.ContainsKey('type') then
    Topic := Req.Query.Items['type']
  else if Req.Query.ContainsKey('topic') then
    Topic := Req.Query.Items['topic'];

  if Req.Query.ContainsKey('data.id') then
    PaymentId := Req.Query.Items['data.id']
  else if Req.Query.ContainsKey('id') then
    PaymentId := Req.Query.Items['id'];

  if (PaymentId.IsEmpty) and (not Req.Body.Trim.IsEmpty) then
  begin
    BodyJson := TJSONObject.ParseJSONValue(Req.Body) as TJSONObject;
    if Assigned(BodyJson) then
    try
      if Topic.IsEmpty then
        BodyJson.TryGetValue<string>('type', Topic);
      if Topic.IsEmpty then
        BodyJson.TryGetValue<string>('topic', Topic);

      if BodyJson.TryGetValue<TJSONObject>('data', DataObj) and Assigned(DataObj) then
        DataObj.TryGetValue<string>('id', PaymentId);
    finally
      BodyJson.Free;
    end;
  end;

  Processado := False;
  Msg := 'Evento ignorado (não é payment).';

  if (not PaymentId.IsEmpty) and ((Topic.IsEmpty) or SameText(Topic, 'payment')) then
    Processado := ProcessarPagamento(PaymentId, Msg);

  RespJson := TJSONObject.Create;
  RespJson.AddPair('received', TJSONBool.Create(True));
  RespJson.AddPair('processed', TJSONBool.Create(Processado));
  RespJson.AddPair('message', Msg);
  Res.Send<TJSONObject>(RespJson).Status(THTTPStatus.OK);
end;

class procedure TMercadoPagoController.ConsultarPagamento(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  PaymentId, Msg: string;
  Ok: Boolean;
  RespJson: TJSONObject;
begin
  PaymentId := Req.Params.Items['payment_id'].Trim;
  Ok := False;
  Msg := 'payment_id não informado.';

  if not PaymentId.IsEmpty then
    Ok := ProcessarPagamento(PaymentId, Msg);

  RespJson := TJSONObject.Create;
  RespJson.AddPair('ok', TJSONBool.Create(Ok));
  RespJson.AddPair('message', Msg);
  Res.Send<TJSONObject>(RespJson).Status(THTTPStatus.OK);
end;

class procedure TMercadoPagoController.Router;
begin
  THorse
    .Group
      .Prefix('/v1/mercadopago')
      .Post('/preferencia', CriarPreferencia)
      .Post('/webhook', Webhook)
      .Get('/consultar/:payment_id', ConsultarPagamento)
    .&End;
end;

end.
