unit UnitProdutos.Controller;

interface
uses
  Horse,
  Horse.Commons,
  Horse.GBSwagger,
  Classes,
  SysUtils,
  System.Json,
  UnitConnection.Model.Interfaces;

type
  TProdutosController = class
    class procedure Router;
    class function CarregarListaProdutos(Query: iQuery): TJSONArray;
    class procedure Get(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure GetForID(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure Post(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure Put(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure Delete(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure GetImagens(Req: THorseRequest; Res: THorseResponse; Next: TProc);
    class procedure PutImagens(Req: THorseRequest; Res: THorseResponse; Next: TProc);
  end;

implementation

{ TProdutosController }

uses
  UnitDatabase,
  UnitFunctions,
  UnitProdutos.Model,
  UnitProdutoImagens.Model,
  System.Generics.Collections,
  UnitTabela.Helpers, UnitConstants;

class procedure TProdutosController.Delete(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  Produtos: TProdutos;
  QueryClean: iQuery;
  id: Integer;
begin
  Produtos := nil;
  try
    id := Req.Params.Items['id'].ToInteger();
    try
      QueryClean := TDatabase.Query;
      QueryClean.Add('DELETE FROM PRODUTO_IMAGENS WHERE PI_COD_PRO = :ID');
      QueryClean.AddParam('ID', id);
      QueryClean.ExecSQL;
    except
      // Ignora caso a tabela ainda nao exista
    end;
    Produtos := TProdutos.Create(TDatabase.Connection);
    Produtos.Apagar(id);
    Res.Send('').Status(THTTPStatus.NoContent);
  finally
    if Assigned(Produtos) then
      Produtos.DisposeOf;
  end;
end;

class function TProdutosController.CarregarListaProdutos(Query: iQuery): TJSONArray;
var
  aJson: TJSONArray;
  ProdObj, SubObj: TJSONObject;
  OpcoesArr: TJSONArray;
  MapOpcoes: TDictionary<Integer, TJSONArray>;
  MapTemCapa: TDictionary<Integer, Boolean>;
  ContagemImagens: TDictionary<Integer, Integer>;
  IdsList: TStringList;
  CodPro, CodSubPro, QtdImg, I: Integer;
  ImgStr, IdsCsv: string;
begin
  aJson := TJSONArray.Create;
  MapOpcoes := TDictionary<Integer, TJSONArray>.Create;
  MapTemCapa := TDictionary<Integer, Boolean>.Create;
  ContagemImagens := TDictionary<Integer, Integer>.Create;
  IdsList := TStringList.Create;
  try
    Query.Dataset.First;
    while not Query.Dataset.Eof do
    begin
      CodPro := Query.Dataset.FieldByName('PRO_CODIGO').AsInteger;
      ImgStr := Query.Dataset.FieldByName('PRO_IMAGEM').AsString;

      ProdObj := TJSONObject.Create;
      ProdObj.AddPair('codigo', TJSONNumber.Create(CodPro));
      ProdObj.AddPair('nome', Query.Dataset.FieldByName('PRO_NOME').AsString);
      ProdObj.AddPair('valor', TJSONNumber.Create(Query.Dataset.FieldByName('PRO_VALOR').AsFloat));
      ProdObj.AddPair('imagem', ImgStr);
      ProdObj.AddPair('codCategoria', TJSONNumber.Create(Query.Dataset.FieldByName('PRO_CAT').AsInteger));
      ProdObj.AddPair('descricao', Query.Dataset.FieldByName('PRO_DESCRICAO').AsString);
      ProdObj.AddPair('estado', TJSONNumber.Create(Query.Dataset.FieldByName('PRO_ESTADO').AsInteger));
      ProdObj.AddPair('estoque', TJSONNumber.Create(Query.Dataset.FieldByName('PRO_ESTOQUE').AsInteger));
      ProdObj.AddPair('peso_g', TJSONNumber.Create(Query.Dataset.FieldByName('PRO_PESO_G').AsInteger));
      ProdObj.AddPair('comprimento_cm', TJSONNumber.Create(Query.Dataset.FieldByName('PRO_COMPRIMENTO_CM').AsInteger));
      ProdObj.AddPair('largura_cm', TJSONNumber.Create(Query.Dataset.FieldByName('PRO_LARGURA_CM').AsInteger));
      ProdObj.AddPair('altura_cm', TJSONNumber.Create(Query.Dataset.FieldByName('PRO_ALTURA_CM').AsInteger));

      OpcoesArr := TJSONArray.Create;
      ProdObj.AddPair('opcoes', OpcoesArr);

      aJson.Add(ProdObj);
      MapOpcoes.AddOrSetValue(CodPro, OpcoesArr);
      MapTemCapa.AddOrSetValue(CodPro, not ImgStr.Trim.IsEmpty);
      IdsList.Add(CodPro.ToString);

      Query.Dataset.Next;
    end;

    if IdsList.Count > 0 then
    begin
      IdsCsv := String.Join(',', IdsList.ToStringArray);

      // Carrega todas as opcoes (SUBPRODUTOS) dos produtos listados em 1 unica query em lote
      try
        Query.Clear;
        Query.Add(Format(
          'SELECT SUB_CODIGO, SUB_COD_PRO, SUB_VALOR, SUB_IMAGEM, SUB_DESCRICAO, SUB_PESO ' +
          'FROM SUBPRODUTOS WHERE SUB_COD_PRO IN (%s) ORDER BY SUB_COD_PRO, SUB_CODIGO',
          [IdsCsv]
        ));
        Query.Open;
        Query.Dataset.First;
        while not Query.Dataset.Eof do
        begin
          CodSubPro := Query.Dataset.FieldByName('SUB_COD_PRO').AsInteger;
          if MapOpcoes.TryGetValue(CodSubPro, OpcoesArr) then
          begin
            SubObj := TJSONObject.Create;
            SubObj.AddPair('codigo', TJSONNumber.Create(Query.Dataset.FieldByName('SUB_CODIGO').AsInteger));
            SubObj.AddPair('codSubPro', TJSONNumber.Create(CodSubPro));
            SubObj.AddPair('valor', TJSONNumber.Create(Query.Dataset.FieldByName('SUB_VALOR').AsFloat));
            SubObj.AddPair('imagem', Query.Dataset.FieldByName('SUB_IMAGEM').AsString);
            SubObj.AddPair('descricao', Query.Dataset.FieldByName('SUB_DESCRICAO').AsString);
            SubObj.AddPair('peso', TJSONNumber.Create(Query.Dataset.FieldByName('SUB_PESO').AsFloat));
            OpcoesArr.Add(SubObj);
          end;
          Query.Dataset.Next;
        end;
      except
        // Ignora caso SUBPRODUTOS falhe
      end;

      // Carrega contagem de imagens extras apenas para os produtos retornados
      try
        Query.Clear;
        Query.Add(Format(
          'SELECT PI_COD_PRO, COUNT(*) AS QTD FROM PRODUTO_IMAGENS WHERE PI_COD_PRO IN (%s) GROUP BY PI_COD_PRO',
          [IdsCsv]
        ));
        Query.Open;
        Query.Dataset.First;
        while not Query.Dataset.Eof do
        begin
          ContagemImagens.AddOrSetValue(
            Query.Dataset.FieldByName('PI_COD_PRO').AsInteger,
            Query.Dataset.FieldByName('QTD').AsInteger
          );
          Query.Dataset.Next;
        end;
      except
        // Ignora silenciosamente caso PRODUTO_IMAGENS ainda nao exista
      end;
    end;

    // Preenche qtd_imagens em todos os objetos retornados
    for I := 0 to aJson.Count - 1 do
    begin
      ProdObj := aJson.Items[I] as TJSONObject;
      CodPro := (ProdObj.GetValue('codigo') as TJSONNumber).AsInt;
      if (not ContagemImagens.TryGetValue(CodPro, QtdImg)) or (QtdImg <= 0) then
      begin
        if MapTemCapa.ContainsKey(CodPro) and MapTemCapa[CodPro] then
          QtdImg := 1
        else
          QtdImg := 0;
      end;
      ProdObj.AddPair('qtd_imagens', TJSONNumber.Create(QtdImg));
    end;

    Result := aJson;
  finally
    IdsList.Free;
    ContagemImagens.Free;
    MapTemCapa.Free;
    MapOpcoes.Free;
  end;
end;

class procedure TProdutosController.Get(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  aJson: TJSONArray;
  Query: iQuery;
  Filtros: TStringList;
  ParamName, ParamValue, QueryParams: string;
  Limite, Pagina, Pular, IntVal: Integer;
  SQLBase, WhereClause: string;
const
  COLS_PRODUTOS = 'PRO_CODIGO, PRO_NOME, PRO_VALOR, PRO_IMAGEM, PRO_CAT, PRO_DESCRICAO, ' +
                  'PRO_ESTADO, PRO_ESTOQUE, PRO_PESO_G, PRO_COMPRIMENTO_CM, PRO_LARGURA_CM, PRO_ALTURA_CM';
begin
  Query := TDatabase.Query;
  Filtros := TStringList.Create;
  try
    Limite := 10;
    Pagina := 1;

    if Req.Query.ContainsKey('limit') then
      Limite := StrToIntDef(Req.Query.Items['limit'], 10);
    if Req.Query.ContainsKey('page') then
      Pagina := StrToIntDef(Req.Query.Items['page'], 1);

    if Pagina < 1 then
      Pagina := 1;
    Pular := (Pagina - 1) * Limite;

    if Limite > 0 then
      SQLBase := Format('SELECT FIRST %d SKIP %d %s FROM PRODUTOS', [Limite, Pular, COLS_PRODUTOS])
    else
      SQLBase := Format('SELECT %s FROM PRODUTOS', [COLS_PRODUTOS]);

    for QueryParams in Req.Query.Dictionary.Keys do
    begin
      ParamName := QueryParams.ToUpper;
      ParamValue := Req.Query.Items[QueryParams].Replace('''', '').Trim;

      if (ParamName = 'LIMIT') or (ParamName = 'PAGE') or ParamValue.IsEmpty then
        Continue;

      if (ParamName = 'PRO_CODIGO') or (ParamName = 'PRO_CAT') or
         (ParamName = 'PRO_ESTADO') or (ParamName = 'PRO_ESTOQUE') then
      begin
        if TryStrToInt(ParamValue, IntVal) then
          Filtros.Add(Format('%s = %d', [ParamName, IntVal]));
      end
      else if (ParamName = 'PRO_NOME') or (ParamName = 'PRO_DESCRICAO') then
      begin
        Filtros.Add(Format('%s CONTAINING %s', [ParamName, QuotedStr(ParamValue)]));
      end;
    end;

    Query.Clear;
    Query.Add(SQLBase);
    if Filtros.Count > 0 then
    begin
      WhereClause := 'WHERE ' + String.Join(' AND ', Filtros.ToStringArray);
      Query.Add(WhereClause);
    end;
    Query.Add('ORDER BY PRO_CODIGO');
    Query.Open;

    aJson := CarregarListaProdutos(Query);
    Res.Send<TJSONArray>(aJson);
  finally
    Filtros.Free;
  end;
end;

class procedure TProdutosController.GetForID(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var Produtos: TProdutos;
    aJson: TJSONArray;
    id: Integer;
begin
  aJson := TJSONArray.Create;
  id := Req.Params.Items['id'].ToInteger();
  try
    Produtos := TProdutos.Create(TDatabase.Connection);
    Produtos.CriaTabela;
    Produtos.BuscaDadosTabela(id);
    Res.Send<TJSONObject>(Produtos.ToJsonObject);
  finally
    Produtos.DisposeOf;
  end;
end;

class procedure TProdutosController.Post(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var Produtos: TProdutos;
begin
  try
    Produtos := TProdutos.Create(TDatabase.Connection).fromJson<TProdutos>(Req.Body);
    Produtos.CriaTabela;
    if Produtos.Codigo = 0 then
        Produtos.Codigo := GeraCodigo('PRODUTOS', 'PRO_CODIGO');
    Produtos.SalvaNoBanco(1);
    Res.Send<TJSONObject>(Produtos.ToJsonObject);
  finally
    Produtos.DisposeOf;
  end;
end;

class procedure TProdutosController.Put(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var Produtos: TProdutos;
begin
  try
    Produtos := TProdutos.Create(TDatabase.Connection).fromJson<TProdutos>(Req.Body);
    Produtos.CriaTabela;
    Produtos.SalvaNoBanco(1);
    Res.Send<TJSONObject>(Produtos.ToJsonObject);
  finally
    Produtos.DisposeOf;
  end;
end;

class procedure TProdutosController.GetImagens(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  ImgModel: TProdutoImagens;
  Query: iQuery;
  aJson: TJSONArray;
  Obj: TJSONObject;
  id: Integer;
  CapaStr: string;
begin
  id := Req.Params.Items['id'].ToInteger();
  aJson := TJSONArray.Create;
  ImgModel := TProdutoImagens.Create(TDatabase.Connection);
  try
    ImgModel.CriaTabela;

    Query := TDatabase.Query;
    Query.Add('SELECT PI_CODIGO, PI_COD_PRO, PI_IMAGEM, PI_ORDEM FROM PRODUTO_IMAGENS WHERE PI_COD_PRO = :ID ORDER BY PI_ORDEM, PI_CODIGO');
    Query.AddParam('ID', id);
    Query.Open;

    Query.Dataset.First;
    while not Query.Dataset.Eof do
    begin
      Obj := TJSONObject.Create;
      Obj.AddPair('codigo', TJSONNumber.Create(Query.Dataset.FieldByName('PI_CODIGO').AsInteger));
      Obj.AddPair('codProduto', TJSONNumber.Create(Query.Dataset.FieldByName('PI_COD_PRO').AsInteger));
      Obj.AddPair('imagem', Query.Dataset.FieldByName('PI_IMAGEM').AsString);
      Obj.AddPair('ordem', TJSONNumber.Create(Query.Dataset.FieldByName('PI_ORDEM').AsInteger));
      aJson.Add(Obj);
      Query.Dataset.Next;
    end;

    // Fallback de compatibilidade: retorna PRO_IMAGEM se ainda nao houver registros em PRODUTO_IMAGENS
    if aJson.Count = 0 then
    begin
      Query := TDatabase.Query;
      Query.Add('SELECT PRO_IMAGEM FROM PRODUTOS WHERE PRO_CODIGO = :ID');
      Query.AddParam('ID', id);
      Query.Open;
      if not Query.Dataset.IsEmpty then
      begin
        CapaStr := Query.Dataset.FieldByName('PRO_IMAGEM').AsString.Trim;
        if not CapaStr.IsEmpty then
        begin
          Obj := TJSONObject.Create;
          Obj.AddPair('codigo', TJSONNumber.Create(0));
          Obj.AddPair('codProduto', TJSONNumber.Create(id));
          Obj.AddPair('imagem', CapaStr);
          Obj.AddPair('ordem', TJSONNumber.Create(0));
          aJson.Add(Obj);
        end;
      end;
    end;

    Res.Send<TJSONArray>(aJson);
  finally
    ImgModel.DisposeOf;
  end;
end;

class procedure TProdutosController.PutImagens(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
  id, I, OrdemIdx, CountSalvas: Integer;
  BodyJson, ErrJson, RespJson: TJSONObject;
  ImagensArr: TJSONArray;
  ImgModel: TProdutoImagens;
  Produtos: TProdutos;
  QueryDel: iQuery;
  ImgStr, CapaStr: string;
begin
  id := Req.Params.Items['id'].ToInteger();
  BodyJson := TJSONObject.ParseJSONValue(Req.Body) as TJSONObject;
  if not Assigned(BodyJson) then
  begin
    ErrJson := TJSONObject.Create;
    ErrJson.AddPair('error', 'Body JSON inválido.');
    Res.Send<TJSONObject>(ErrJson).Status(THTTPStatus.BadRequest);
    Exit;
  end;

  ImgModel := TProdutoImagens.Create(TDatabase.Connection);
  Produtos := TProdutos.Create(TDatabase.Connection);
  try
    ImgModel.CriaTabela;

    QueryDel := TDatabase.Query;
    QueryDel.Add('DELETE FROM PRODUTO_IMAGENS WHERE PI_COD_PRO = :ID');
    QueryDel.AddParam('ID', id);
    QueryDel.ExecSQL;

    CapaStr := '';
    CountSalvas := 0;
    OrdemIdx := 0;

    if BodyJson.TryGetValue<TJSONArray>('imagens', ImagensArr) and Assigned(ImagensArr) then
    begin
      for I := 0 to ImagensArr.Count - 1 do
      begin
        if CountSalvas >= 6 then
          Break;
        ImgStr := ImagensArr.Items[I].Value.Trim;
        if ImgStr.IsEmpty then
          Continue;

        ImgModel.Codigo := GeraCodigo('PRODUTO_IMAGENS', 'PI_CODIGO');
        ImgModel.CodProduto := id;
        ImgModel.Imagem := ImgStr;
        ImgModel.Ordem := OrdemIdx;
        ImgModel.SalvaNoBanco(1);

        if OrdemIdx = 0 then
          CapaStr := ImgStr;

        Inc(OrdemIdx);
        Inc(CountSalvas);
      end;
    end;

    // Sincroniza capa na tabela PRODUTOS usando TProdutos para gravacao integra do BLOB
    Produtos.BuscaDadosTabela(id);
    if Produtos.Codigo > 0 then
    begin
      Produtos.Imagem := CapaStr;
      Produtos.SalvaNoBanco(1);
    end;

    RespJson := TJSONObject.Create;
    RespJson.AddPair('codProduto', TJSONNumber.Create(id));
    RespJson.AddPair('qtd_imagens', TJSONNumber.Create(CountSalvas));
    RespJson.AddPair('capa_atualizada', TJSONBool.Create(True));
    Res.Send<TJSONObject>(RespJson).Status(THTTPStatus.OK);
  finally
    Produtos.DisposeOf;
    ImgModel.DisposeOf;
    BodyJson.Free;
  end;
end;

class procedure TProdutosController.Router;
begin
  THorse.Group
        .Prefix('/v1')
        .Route('/produtos')
          .Get(Get)
          .Post(Post)
          .Put(Put)
        .&End
        .Group
        .Prefix('/v1')
        .Route('/produtos/:id')
          .Get(GetForID)
          .Delete(Delete)
        .&End
        .Group
        .Prefix('/v1')
        .Route('/produtos/:id/imagens')
          .Get(GetImagens)
          .Put(PutImagens)
        .&End
end;

initialization
    Swagger
	.BasePath('v1')
    .Path('produtos')
      .Tag('Produto')
      .GET('Lista Todos(as)', 'Lista todos(as) os(as) Produtos')
        .AddResponse(200, 'Opera��o bem Sucedida')
          .Schema(TProdutos)
          .IsArray(True)
        .&End
        .AddResponse(400).&End
        .AddResponse(500).&End
      .&End
      .POST('Criar Produto', 'Cria um(a) novo(a) Produto')
        .AddParamBody('Dados do(a) Produto', 'Produto')
          .Required(True)
          .Schema(TProdutos)
        .&End
        .AddResponse(201, 'Created')
          .Schema(TProdutos)
        .&End
        .AddResponse(400, 'BadRequest')
          .Schema(TAPIError)
        .&End
        .AddResponse(500).&End
      .&End
      .PUT('Atualiza Produto', 'Atualiza os dados de um(a) Produto')
        .AddParamBody('Dados do(a) Produto', 'Produto')
          .Required(True)
          .Schema(TProdutos)
        .&End
        .AddResponse(200, 'Ok')
          .Schema(TProdutos)
        .&End
        .AddResponse(400, 'BadRequest')
          .Schema(TAPIError)
        .&End
        .AddResponse(500).&End
      .&End
    .&End
  .&End
  .BasePath('v1')
    .Path('produtos/{id}')
      .Tag('Produto')
      .GET('Obtem um(a) Produto')
        .AddParamPath('id', 'Id do(a) Produto para buscar')
          .Required(True)
          .Schema(SWAG_INTEGER)
        .&End
        .AddResponse(200, 'Opera��o bem Sucedida')
          .Schema(TProdutos)
        .&End
        .AddResponse(404, 'Produto n�o encontrado(a)').&End
        .AddResponse(400, 'BadRequest')
          .Schema(TAPIError)
        .&End
        .AddResponse(500).&End
      .&End
      .DELETE('Apagar um(a) Produto')
        .AddParamPath('id', 'id do(a) Produto para deletar')
          .Required(True)
          .Schema(SWAG_INTEGER)
        .&End
        .AddResponse(404, 'Produto n�o encontrado(a)').&End
        .AddResponse(400, 'BadRequest')
          .Schema(TAPIError)
        .&End
        .AddResponse(500).&End
      .&End
    .&End
  .&End

end.