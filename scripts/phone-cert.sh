#!/bin/sh
# Trusted local HTTPS for testing the camera on a phone (phone cameras need https).
# Makes a private certificate authority once, then a server certificate for this Mac's
# local name and current Wi-Fi address. Everything is written OUTSIDE the project, to
# ~/Downloads/my-portfolio-https/, so no key can ever be committed or published.
# Run again whenever the Mac's Wi-Fi address changes: the authority stays the same, so the
# phone does not need a new profile.
set -e
DIR="$HOME/Downloads/my-portfolio-https"
mkdir -p "$DIR"
chmod 700 "$DIR"
cd "$DIR"

NAME="$(scutil --get LocalHostName 2>/dev/null || hostname -s).local"
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo 127.0.0.1)"

if [ ! -f ca.key ]; then
  openssl genrsa -out ca.key 2048 2>/dev/null
  openssl req -x509 -new -key ca.key -sha256 -days 825 -out portfolio-test-ca.crt \
    -subj "/CN=Portfolio local test CA (this Mac only)" \
    -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign"
  chmod 600 ca.key
fi

cat > server.ext <<EOF
basicConstraints=CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:$NAME,DNS:localhost,IP:$IP,IP:127.0.0.1
EOF
openssl genrsa -out server.key 2048 2>/dev/null
chmod 600 server.key
openssl req -new -key server.key -out server.csr -subj "/CN=$NAME"
# Apple devices accept server certificates valid for at most 825 days; 397 stays well inside.
openssl x509 -req -in server.csr -CA portfolio-test-ca.crt -CAkey ca.key -CAcreateserial \
  -out server.crt -days 397 -sha256 -extfile server.ext 2>/dev/null
rm -f server.csr server.ext

echo "Certificates are in $DIR"
echo "Phone addresses: https://$NAME:4443/  or  https://$IP:4443/"
