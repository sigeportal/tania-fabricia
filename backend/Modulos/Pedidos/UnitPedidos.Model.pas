unit UnitPedidos.Model;

interface

uses
  {$IFDEF PORTALORM}
  UnitPortalORM.Model, UnitPedEst.Model,
  {$ELSE}
  UnitBancoDeDados.Model,
  {$ENDIF}
  System.Json, UnitAdicionais.Model;

type
  [TRecursoServidor('/pedidos')]
  [TNomeTabela('PEDIDOS', 'PED_CODIGO')]
  TPedidos = class(TTabela)
  private
    { private declarations }
    FCodigo: integer;
    FData: TDateTime;
    FCli: integer;
    FValor: double;
    FFun: integer;
    FTipo: string;
    FObs: string;
    FEntrega_viagem: string;
    FTroco: double;
    FTaxa_entrega: double;
    FCli_nome: string;
    FEnd_entrega: string;
    FTipo_pgm: integer;
    FHora: TTime;
    FTempo_previsto: TTime;
    FId: string;
    FCpf_cnpj: string;
    FEstado: string;
    FVlr_pago: double;
    FNumero_publico: string;
    FEmail: string;
    FTelefone: string;
    FTipo_entrega: string;
    FCodigo_rastreio: string;
    FLink_rastreio: string;
    FMp_preference_id: string;
    FMp_payment_id: string;
    FMp_status: string;
    FItens: TArray<TPedEst>;
  public
    { public declarations }
    [TCampo('PED_CODIGO', 'INTEGER NOT NULL PRIMARY KEY')]
    property Codigo: integer read FCodigo write FCodigo;
    [TCampo('PED_DATA', 'DATE')]
    property Data: TDateTime read FData write FData;
    [TCampo('PED_CLI', 'INTEGER')]
    property Cli: integer read FCli write FCli;
    [TCampo('PED_VALOR', 'NUMERIC(9,2)')]
    property Valor: double read FValor write FValor;
    [TCampo('PED_OBS', 'VARCHAR(100)')]
    property Obs: string read FObs write FObs;
    [TCampo('PED_TROCO', 'NUMERIC(9,2)')]
    property Troco: double read FTroco write FTroco;
    [TCampo('PED_TAXA_ENTREGA', 'NUMERIC(9,2)')]
    property Taxa_entrega: double read FTaxa_entrega write FTaxa_entrega;
    [TCampo('PED_CLI_NOME', 'VARCHAR(200)')]
    property Cli_nome: string read FCli_nome write FCli_nome;
    [TCampo('PED_END_ENTREGA', 'VARCHAR(200)')]
    property End_entrega: string read FEnd_entrega write FEnd_entrega;
    [TCampo('PED_TIPO_PGM', 'INTEGER')]
    property Tipo_pgm: integer read FTipo_pgm write FTipo_pgm;
    [TCampo('PED_HORA', 'TIME')]
    property Hora: TTime read FHora write FHora;
    [TCampo('PED_TEMPO_PREVISTO', 'TIME')]
    property Tempo_previsto: TTime read FTempo_previsto write FTempo_previsto;
    [TCampo('PED_CPF_CNPJ', 'VARCHAR(18)')]
    property Cpf_cnpj: string read FCpf_cnpj write FCpf_cnpj;
    [TCampo('PED_ESTADO', 'VARCHAR(30)')]
    property Estado: string read FEstado write FEstado;
    [TCampo('PED_VLR_PAGO', 'NUMERIC(9,2)')]
    property Vlr_pago: double read FVlr_pago write FVlr_pago;
    [TCampo('PED_NUMERO_PUBLICO', 'VARCHAR(30)')]
    property Numero_publico: string read FNumero_publico write FNumero_publico;
    [TCampo('PED_EMAIL', 'VARCHAR(150)')]
    property Email: string read FEmail write FEmail;
    [TCampo('PED_TELEFONE', 'VARCHAR(30)')]
    property Telefone: string read FTelefone write FTelefone;
    [TCampo('PED_TIPO_ENTREGA', 'VARCHAR(30)')]
    property Tipo_entrega: string read FTipo_entrega write FTipo_entrega;
    [TCampo('PED_CODIGO_RASTREIO', 'VARCHAR(60)')]
    property Codigo_rastreio: string read FCodigo_rastreio write FCodigo_rastreio;
    [TCampo('PED_LINK_RASTREIO', 'VARCHAR(300)')]
    property Link_rastreio: string read FLink_rastreio write FLink_rastreio;
    [TCampo('PED_MP_PREFERENCE_ID', 'VARCHAR(100)')]
    property Mp_preference_id: string read FMp_preference_id write FMp_preference_id;
    [TCampo('PED_MP_PAYMENT_ID', 'VARCHAR(100)')]
    property Mp_payment_id: string read FMp_payment_id write FMp_payment_id;
    [TCampo('PED_MP_STATUS', 'VARCHAR(40)')]
    property Mp_status: string read FMp_status write FMp_status;
    property Itens: TArray<TPedEst> read FItens write FItens;
  end;

  TPedidosResponse = class
  private
    { private declarations }
    FCodigo: integer;
    FData: TDate;
    FCli: integer;
    FValor: double;
    FFun: integer;
    FTipo: string;
    FObs: string;
    FEntrega_viagem: string;
    FTroco: double;
    FTaxa_entrega: double;
    FCli_nome: string;
    FEnd_entrega: string;
    FTipo_pgm: integer;
    FHora: TTime;
    FTempo_previsto: TTime;
    FId: string;
    FCpf_cnpj: string;
    FEstado: string;
    FVlr_pago: double;
    FNumero_publico: string;
    FEmail: string;
    FTelefone: string;
    FTipo_entrega: string;
    FCodigo_rastreio: string;
    FLink_rastreio: string;
    FMp_preference_id: string;
    FMp_payment_id: string;
    FMp_status: string;
    FItens: TArray<TPedEstResponse>;
  public
    { public declarations }
    property Codigo: integer read FCodigo write FCodigo;
    property Data: TDate read FData write FData;
    property Cli: integer read FCli write FCli;
    property Valor: double read FValor write FValor;
    property Obs: string read FObs write FObs;
    property Troco: double read FTroco write FTroco;
    property Taxa_entrega: double read FTaxa_entrega write FTaxa_entrega;
    property Cli_nome: string read FCli_nome write FCli_nome;
    property End_entrega: string read FEnd_entrega write FEnd_entrega;
    property Tipo_pgm: integer read FTipo_pgm write FTipo_pgm;
    property Hora: TTime read FHora write FHora;
    property Tempo_previsto: TTime read FTempo_previsto write FTempo_previsto;
    property Cpf_cnpj: string read FCpf_cnpj write FCpf_cnpj;
    property Estado: string read FEstado write FEstado;
    property Vlr_pago: double read FVlr_pago write FVlr_pago;
    property Numero_publico: string read FNumero_publico write FNumero_publico;
    property Email: string read FEmail write FEmail;
    property Telefone: string read FTelefone write FTelefone;
    property Tipo_entrega: string read FTipo_entrega write FTipo_entrega;
    property Codigo_rastreio: string read FCodigo_rastreio write FCodigo_rastreio;
    property Link_rastreio: string read FLink_rastreio write FLink_rastreio;
    property Mp_preference_id: string read FMp_preference_id write FMp_preference_id;
    property Mp_payment_id: string read FMp_payment_id write FMp_payment_id;
    property Mp_status: string read FMp_status write FMp_status;
    property Itens: TArray<TPedEstResponse> read FItens write FItens;
    class function FromJsonString(JsonString: string): TPedidosResponse;
    function ToJsonObject: TJsonObject;
  end;

implementation

uses
	Rest.Json;

{ TPedidosResponse }

class function TPedidosResponse.FromJsonString(JsonString: string): TPedidosResponse;
begin
  Result := TJson.JsonToObject<TPedidosResponse>(JsonString);
end;

function TPedidosResponse.ToJsonObject: TJsonObject;
begin
	Result := TJson.ObjectToJsonObject(Self);
end;

end.
