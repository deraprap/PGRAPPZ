const axios = require("axios")
const qs = require("qs")
const readline = require("readline-sync")

const BASE_URL = "https://app.orderkuota.com:443/api/v2"
const APP_VERSION_NAME = "25.08.11"
const APP_VERSION_CODE = "250327"
const APP_REG_ID = "di123abc:APA91bFakeByTehtarik"
const USER_AGENT = "okhttp/4.12.0"

const headers = {
  "Host": "app.orderkuota.com",
  "User-Agent": USER_AGENT,
  "Content-Type": "application/x-www-form-urlencoded",
}

async function loginAwal(username, password) {
  const payload = qs.stringify({
    username,
    password,
    app_reg_id: APP_REG_ID,
    app_version_code: APP_VERSION_CODE,
    app_version_name: APP_VERSION_NAME,
  })

  try {
    const res = await axios.post(`${BASE_URL}/login`, payload, { headers })
    const data = res.data
console.log(data)
if (data.success) {
      console.log("📨 OTP telah dikirim ke email kamu.")
      return true
} else {
console.log(data)
return false
}
  } catch (err) {
    console.error("❌ Error login awal:", err.response?.data || err.message)
    return false
  }
}

async function verifyOtp(username, otp) {
  const payload = qs.stringify({
    username,
    password: otp,
    app_reg_id: APP_REG_ID,
    app_version_code: APP_VERSION_CODE,
    app_version_name: APP_VERSION_NAME,
  })

  try {
    const res = await axios.post(`${BASE_URL}/login`, payload, { headers })
    const data = res.data
console.log(data)
    if (data.success) {
      console.log("✅ OTP terverifikasi, login berhasil!")
      console.log("🔐 Token:", data.results.token)
      return {
        token: data.results.token,
        username: username,
      }
    } else {
      console.log("❌ Verifikasi OTP gagal:", data)
      return null
    }
  } catch (err) {
    console.error("❌ Error verifikasi OTP:", err.response?.data || err.message)
    return null
  }
}


(async () => {
  console.log("=== TEHTARIK STORE JAYA JAYA JAYA ===")
  const email = readline.question("Username: ")
  const password = readline.question("🔑 Password: ")

  const lanjut = await loginAwal(email, password)
  if (!lanjut) return

  const otp = readline.question("📩 Masukkan OTP dari Email: ")
  const auth = await verifyOtp(email, otp)
})()
