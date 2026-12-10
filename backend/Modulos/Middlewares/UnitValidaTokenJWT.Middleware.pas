unit UnitValidaTokenJWT.Middleware;

interface

uses
	Horse,
	Horse.JWT,
	System.SysUtils,
	System.StrUtils;

procedure MiddlewareDoc(Req: THorseRequest; Res: THorseResponse; Next: TNextProc);

implementation

procedure MiddlewareDoc(Req: THorseRequest; Res: THorseResponse; Next: TNextProc);
var
	path      : string;
	method    : string;
	SECRET_KEY: string;
begin
	SECRET_KEY := GetEnvironmentVariable('SECRET_KEY');
	
	path := Req.RawWebRequest.PathInfo;
	method := Req.RawWebRequest.Method;
	if (not path.StartsWith('/swagger')) and
     (not path.StartsWith('/v1/login')) and
     (not path.StartsWith('/v1/pedidos/rastrear')) and
     (not path.StartsWith('/v1/mercadopago/webhook')) and
     (not path.StartsWith('/v1/correios')) and
     (not (SameText(method, 'GET') and (path.StartsWith('/v1/produtos') or path.StartsWith('/v1/categorias')))) then
		HorseJWT(SECRET_KEY)(Req, Res, Next)
	else
		Next;
end;

end.
