unit UnitCategorias.Controller;

interface

uses
	Horse,
	Horse.Commons,
	Horse.GBSwagger,
	Classes,
	SysUtils,
	System.Json;

type
	TCategoriasController = class
	public
		class procedure Router;
		class procedure Get(Req: THorseRequest; Res: THorseResponse; Next: TProc);
		class procedure GetForID(Req: THorseRequest; Res: THorseResponse; Next: TProc);
		class procedure Post(Req: THorseRequest; Res: THorseResponse; Next: TProc);
		class procedure Put(Req: THorseRequest; Res: THorseResponse; Next: TProc);
		class procedure Delete(Req: THorseRequest; Res: THorseResponse; Next: TProc);
		class procedure GetProdutosPorCategoria(Req: THorseRequest; Res: THorseResponse);
	end;

implementation

{ TCategoriasController }

uses
	UnitConnection.Model.Interfaces,
	UnitDatabase,
	UnitFunctions,
	UnitCategorias.Model,
	UnitTabela.Helpers,
	UnitConstants,
	UnitProdutos.Model,
	UnitProdutos.Controller,
	System.Generics.Collections;

class procedure TCategoriasController.Delete(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
	Categorias: TCategorias;
	id        : Integer;
begin
	try
		id         := Req.Params.Items['id'].ToInteger();
		Categorias := TCategorias.Create(TDatabase.Connection);
		Categorias.Apagar(id);
		Res.Send('').Status(THTTPStatus.NoContent);
	finally
		Categorias.DisposeOf;
	end;
end;

class procedure TCategoriasController.Get(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
	aJson                             : TJSONArray;
	CatObj                            : TJSONObject;
	Query                             : iQuery;
	Filtros                           : TStringList;
	ParamName, ParamValue, QueryParams: string;
	Total, IntVal                     : Integer;
	SQLBase, WhereClause              : string;
begin
	aJson   := TJSONArray.Create;
	Query   := TDatabase.Query;
	Filtros := TStringList.Create;
	try
		if Req.Query.ContainsKey('total') then
		begin
			Total := StrToIntDef(Req.Query.Items['total'], 0);
			if Total > 0 then
				SQLBase := Format('SELECT FIRST %d CAT_CODIGO, CAT_NOME, CAT_IMAGEM, CAT_SLUG, CAT_DESCRICAO, CAT_ESTADO FROM CATEGORIAS', [Total])
			else
				SQLBase := 'SELECT CAT_CODIGO, CAT_NOME, CAT_IMAGEM, CAT_SLUG, CAT_DESCRICAO, CAT_ESTADO FROM CATEGORIAS';
		end
		else
			SQLBase := 'SELECT CAT_CODIGO, CAT_NOME, CAT_IMAGEM, CAT_SLUG, CAT_DESCRICAO, CAT_ESTADO FROM CATEGORIAS';

		for QueryParams in Req.Query.Dictionary.Keys do
		begin
			ParamName  := QueryParams.ToUpper;
			ParamValue := Req.Query.Items[QueryParams].Replace('''', '').Trim;

			if (ParamName = 'TOTAL') or ParamValue.IsEmpty then
				Continue;

			if (ParamName = 'CAT_CODIGO') or (ParamName = 'CAT_ESTADO') then
			begin
				if TryStrToInt(ParamValue, IntVal) then
					Filtros.Add(Format('%s = %d', [ParamName, IntVal]));
			end
			else if (ParamName = 'CAT_NOME') or (ParamName = 'CAT_SLUG') or (ParamName = 'CAT_DESCRICAO') then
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
		Query.Add('ORDER BY CAT_CODIGO');
		Query.Open;

		Query.Dataset.First;
		while not Query.Dataset.Eof do
		begin
			CatObj := TJSONObject.Create;
			CatObj.AddPair('codigo', TJSONNumber.Create(Query.Dataset.FieldByName('CAT_CODIGO').AsInteger));
			CatObj.AddPair('nome', Query.Dataset.FieldByName('CAT_NOME').AsString);
			CatObj.AddPair('imagem', Query.Dataset.FieldByName('CAT_IMAGEM').AsString);
			CatObj.AddPair('slug', Query.Dataset.FieldByName('CAT_SLUG').AsString);
			CatObj.AddPair('descricao', Query.Dataset.FieldByName('CAT_DESCRICAO').AsString);
			CatObj.AddPair('estado', TJSONNumber.Create(Query.Dataset.FieldByName('CAT_ESTADO').AsInteger));
			aJson.Add(CatObj);
			Query.Dataset.Next;
		end;

		Res.Send<TJSONArray>(aJson);
	finally
		Filtros.Free;
	end;
end;

class procedure TCategoriasController.GetForID(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
	Categorias: TCategorias;
	aJson     : TJSONArray;
	id        : Integer;
begin
	aJson := TJSONArray.Create;
	id    := Req.Params.Items['id'].ToInteger();
	try
		Categorias := TCategorias.Create(TDatabase.Connection);
		Categorias.CriaTabela;
		Categorias.BuscaDadosTabela(id);
		Res.Send<TJSONObject>(Categorias.ToJsonObject);
	finally
		Categorias.DisposeOf;
	end;
end;

class procedure TCategoriasController.Post(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
	Categorias: TCategorias;
begin
	try
		Categorias := TCategorias.Create(TDatabase.Connection).fromJson<TCategorias>(Req.Body);
		Categorias.CriaTabela;
		if Categorias.Codigo = 0 then
			Categorias.Codigo := GeraCodigo('CATEGORIAS', 'CAT_CODIGO');
		Categorias.SalvaNoBanco(1);
		Res.Send<TJSONObject>(Categorias.ToJsonObject);
	finally
		Categorias.DisposeOf;
	end;
end;

class procedure TCategoriasController.Put(Req: THorseRequest; Res: THorseResponse; Next: TProc);
var
	Categorias: TCategorias;
begin
	try
		Categorias := TCategorias.Create(TDatabase.Connection).fromJson<TCategorias>(Req.Body);
		Categorias.CriaTabela;
		Categorias.SalvaNoBanco(1);
		Res.Send<TJSONObject>(Categorias.ToJsonObject);
	finally
		Categorias.DisposeOf;
	end;
end;

class procedure TCategoriasController.GetProdutosPorCategoria(Req: THorseRequest; Res: THorseResponse);
var
	Query        : iQuery;
	ListaProdutos: TJSONArray;
	CodCategoria : Integer;
	Limite       : Integer;
	Pagina       : Integer;
	Pular        : Integer;
	SQL          : string;
const
	COLS_PRODUTOS = 'PRO_CODIGO, PRO_NOME, PRO_VALOR, PRO_IMAGEM, PRO_CAT, PRO_DESCRICAO, ' +
	                'PRO_ESTADO, PRO_ESTOQUE, PRO_PESO_G, PRO_COMPRIMENTO_CM, PRO_LARGURA_CM, PRO_ALTURA_CM';
begin
	if not Req.Params.ContainsKey('id') then
		raise Exception.Create('Id da categoria não informado!');
	CodCategoria := Req.Params.Items['id'].ToInteger();
	Query        := TDatabase.Query;

	Limite := 10;
	Pagina := 1;

	if Req.Query.ContainsKey('limit') then
		Limite := StrToIntDef(Req.Query.Items['limit'], 10);
	if Req.Query.ContainsKey('page') then
		Pagina := StrToIntDef(Req.Query.Items['page'], 1);

	if Pagina < 1 then
		Pagina := 1;
	Pular := (Pagina - 1) * Limite;

	Query.Clear;
	if Limite > 0 then
		SQL := Format('SELECT FIRST %d SKIP %d %s FROM PRODUTOS WHERE PRO_CAT = :CATEGORIA ORDER BY PRO_CODIGO', [Limite, Pular, COLS_PRODUTOS])
	else
		SQL := Format('SELECT %s FROM PRODUTOS WHERE PRO_CAT = :CATEGORIA ORDER BY PRO_CODIGO', [COLS_PRODUTOS]);

	Query.Add(SQL);
	Query.AddParam('CATEGORIA', CodCategoria);
	Query.Open();

	ListaProdutos := TProdutosController.CarregarListaProdutos(Query);
	Res.Send<TJSONArray>(ListaProdutos);
end;

class procedure TCategoriasController.Router;
begin
	THorse
  .Group
    .Prefix('/v1')
    .Route('/categorias')
    .Get(Get)
    .Post(Post)
    .Put(Put)
  .&End

  .Group
    .Prefix('/v1')
    .Route('/categorias/:id')
    .Get(GetForID)
    .Delete(Delete)
  .&End

  .Group
    .Prefix('/v1')
    .Route('/categorias/produtos/:id')
    .Get(GetProdutosPorCategoria)
  .&End
end;

initialization

  Swagger
    .BasePath('v1')
      .Path('categorias')
        .Tag('Categoria')
      .Get('Lista Todos(as)', 'Lista todos(as) os(as) Categorias')
         .AddResponse(200, 'Operaï¿½ï¿½o bem Sucedida')
            .Schema(TCategorias)
            .IsArray(True)
          .&End
            .AddResponse(400)
              .&End
            .AddResponse(500)
              .&End
        .&End
      .Post('Criar Categoria', 'Cria um(a) novo(a) Categoria')
        .AddParamBody('Dados do(a) Categoria', 'Categoria')
          .Required(True)
          .Schema(TCategorias)
        .&End
        .AddResponse(201, 'Created')
          .Schema(TCategorias)
        .&End
        .AddResponse(400, 'BadRequest')
          .Schema(TAPIError)
        .&End
        .AddResponse(500)
        .&End
    .&End
    .Put('Atualiza Categoria', 'Atualiza os dados de um(a) Categoria')
      .AddParamBody('Dados do(a) Categoria', 'Categoria')
        .Required(True)
        .Schema(TCategorias)
      .&End
        .AddResponse(200, 'Ok')
          .Schema(TCategorias)
      .&End
        .AddResponse(400, 'BadRequest')
           .Schema(TAPIError)
	      .&End
        .AddResponse(500)
        .&End
      .&End
    .&End
  .&End
  .BasePath('v1')
    .Path('categorias/{id}')
      .Tag('Categoria')
    .Get('Obtem um(a) Categoria')
        .AddParamPath('id', 'Id do(a) Categoria para buscar')
            .Required(True)
            .Schema(SWAG_INTEGER)
          .&End
        .AddResponse(200, 'Operaï¿½ï¿½o bem Sucedida')
          .Schema(TCategorias)
          .&End
        .AddResponse(404, 'Categoria nï¿½o encontrado(a)')
          .&End
        .AddResponse(400, 'BadRequest')
            .Schema(TAPIError)
          .&End
        .AddResponse(500)
        .&End
      .&End
    .Delete('Apagar um(a) Categoria')
        .AddParamPath('id', 'id do(a) Categoria para deletar')
          .Required(True)
            .Schema(SWAG_INTEGER)
          .&End
        .AddResponse(404, 'Categoria nï¿½o encontrado(a)')
          .&End
       .AddResponse(400, 'BadRequest')
          .Schema(TAPIError)
        .&End
       .AddResponse(500)
        .&End
        .&End
      .&End
    .&End
  .BasePath('v1')
    .Path('categorias/produtos/{id}')
      .Tag('Categoria')
	  .Get('Obtem os produtos de um(a) Categoria')
        .AddParamPath('id', 'Id do(a) Categoria para buscar')
          .Required(True)
            .Schema(SWAG_INTEGER)
        .&End
          .AddResponse(200, 'Operaï¿½ï¿½o bem Sucedida')
              .Schema(TCategorias)
          .&End
            .AddResponse(404, 'Categoria nï¿½o encontrado(a)')
              .&End
              .AddResponse(400, 'BadRequest')
                  .Schema(TAPIError)
                .&End
              .AddResponse(500)
                .&End
          .&End
      .&End
  .&End

end.
