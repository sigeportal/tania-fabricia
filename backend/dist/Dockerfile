FROM jacobalberty/firebird:2.5-sc

ENV CAMINHO_BD=portalsoft.net.br:/home/TANIA_FABRICIA/Dados/PRINCIPAL.FDB
ENV DB_USER=SYSDBA
ENV DB_PASS=masterkey
ENV PORT=8080
ENV TZ=America/Sao_Paulo
ENV SECRET_KEY=Portal@3694_05557971000150

# Substitui repositórios descontinuados pelo archive.debian.org e desativa checagem de expiração
# Instala dependências nativas exigidas pelo binário Delphi no Linux:
# - libcurl3-gnutls: fornece libcurl-gnutls.so.4 (DT_NEEDED obrigatório no Delphi Linux)
# - zlib1g: libz.so.1 para compressão e requisições HTTP
# - libicu67: bibliotecas de internacionalização/Unicode (libicuuc.so e libicui18n.so)
RUN echo "deb http://archive.debian.org/debian bullseye main contrib non-free" > /etc/apt/sources.list \
    && echo 'Acquire::Check-Valid-Until "false";' > /etc/apt/apt.conf.d/99no-check-valid-until \
    && export DEBIAN_FRONTEND=noninteractive \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        tzdata \
        libcurl3-gnutls \
        zlib1g \
        libicu67 \
    && ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone \
    && ln -sf /usr/lib/x86_64-linux-gnu/libcurl-gnutls.so.4 /usr/lib/x86_64-linux-gnu/libcurl-gnutls.so \
    && ln -sf /usr/lib/x86_64-linux-gnu/libcurl-gnutls.so.4 /usr/lib/x86_64-linux-gnu/libcurl.so.4 \
    && ln -sf /usr/lib/x86_64-linux-gnu/libcurl-gnutls.so.4 /usr/lib/x86_64-linux-gnu/libcurl.so \
    && ln -sf /usr/lib/x86_64-linux-gnu/libcurl-gnutls.so.4 /usr/lib/libcurl-gnutls.so.4 \
    && ln -sf /usr/lib/x86_64-linux-gnu/libcurl-gnutls.so.4 /usr/lib/libcurl.so.4 \
    && ln -sf /usr/lib/x86_64-linux-gnu/libcurl-gnutls.so.4 /usr/lib/libcurl.so \
    && (ln -sf /usr/lib/x86_64-linux-gnu/libfbclient.so.2 /usr/lib/x86_64-linux-gnu/libfbclient.so || true) \
    && (ln -sf /usr/lib/x86_64-linux-gnu/libfbclient.so.2 /usr/lib/libfbclient.so || true) \
    && (ln -sf /usr/lib/x86_64-linux-gnu/libfbclient.so.2 /usr/lib/libgds.so || true) \
    && rm -rf /var/lib/apt/lists/*

ENV LD_LIBRARY_PATH=/usr/lib/x86_64-linux-gnu:/usr/lib:/opt/firebird/lib:$LD_LIBRARY_PATH

WORKDIR /app

COPY ./backend /app/backend
RUN chmod +x /app/backend

EXPOSE 8080

ENTRYPOINT ["/app/backend"]
