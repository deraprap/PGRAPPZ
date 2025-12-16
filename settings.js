global.nomerbot = "6283167328679@s.whatsapp.net" //Nomermu ( Pakai 62 Jika Nomer Indo ) + @s.whatsapp.net
global.namabot = "RAPPSSTORES-BOT"
global.nomerowner = "6285187916348@s.whatsapp.net"
global.session = "TEHTARIK"
global.logopath = "./logo.jpg"

const okeconnect = {
  username: "",
    token: "",
  qrstring: ""
}

const alerts = {
  daftar: "Kamu sudah mendaftar.",
  owner: "Hanya untuk owner bot.",
  admin: "Hanya untuk admin grup.",
  grup: "Hanya bisa digunakan di grup.",
  pribadi: "Hanya bisa digunakan di private chat.",
  botadmin: "Bot harus menjadi admin terlebih dahulu.",
  kategori: "Belum ada kategori produk apapun!"
}

const BASE_URL = `https://app.orderkuota.com:443/api/v2/qris/mutasi/${okeconnect.token.split(":")[0]}`
const APP_VERSION_NAME = "25.08.11"
const APP_VERSION_CODE = "250811"
const APP_REG_ID = "di123abc:APA91bFakeTokenJustForBypass"
const USER_AGENT = "okhttp/4.12.0"
const headers = {
  "Host": "app.orderkuota.com",
  "User-Agent": USER_AGENT,
  "Content-Type": "application/x-www-form-urlencoded",
}

module.exports = { okeconnect, alerts, BASE_URL, APP_VERSION_NAME, APP_VERSION_CODE, APP_REG_ID, USER_AGENT, headers }