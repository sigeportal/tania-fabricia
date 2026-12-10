unit UnitProdutoImagens.Model;

interface

uses
  {$IFDEF PORTALORM}
  UnitPortalORM.Model,
  {$ELSE}
  UnitBancoDeDados.Model,
  {$ENDIF}
  UnitFuncoesComuns;

type
  [TNomeTabela('PRODUTO_IMAGENS', 'PI_CODIGO')]
  TProdutoImagens = class(TTabela)
  private
    FCodigo: integer;
    FCodProduto: integer;
    FImagem: string;
    FOrdem: integer;
  public
    [TCampo('PI_CODIGO', 'INTEGER NOT NULL PRIMARY KEY')]
    property Codigo: integer read FCodigo write FCodigo;
    [TCampo('PI_COD_PRO', 'INTEGER')]
    property CodProduto: integer read FCodProduto write FCodProduto;
    [TCampo('PI_IMAGEM', 'BLOB SUB_TYPE 1 SEGMENT SIZE 16384')]
    property Imagem: string read FImagem write FImagem;
    [TCampo('PI_ORDEM', 'INTEGER')]
    property Ordem: integer read FOrdem write FOrdem;
  end;

implementation

end.
