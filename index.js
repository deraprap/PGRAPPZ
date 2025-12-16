const { makeWASocket, DisconnectReason, useMultiFileAuthState, Browsers, proto, generateWAMessageFromContent } = require("wileys")
const pino = require("pino")
let QRCode = require("qrcode")
const { alerts, okeconnect, BASE_URL, APP_VERSION_NAME, APP_VERSION_CODE, APP_REG_ID, USER_AGENT, headers } = require("./settings.js")
const inquirer = require("inquirer")
const fs = require("fs")
const md5 = require("md5")
const path = require("path")
const toMs = require("ms")
let usr = {}
const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
let editstok = {}
let deposituser = {}
const cron = require('node-cron');
const os = require('os');
const archiver = require("archiver")
const { createCanvas, loadImage } = require('canvas')


async function generateBanner({ number, profilePicUrl, event = "welcome" }) {
  const canvasWidth = 1024;
  const canvasHeight = 400;
  const logoSize = 160;

  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = "#36393F";
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.fillStyle = "#7289DA";
  ctx.fillRect(0, 0, 12, canvasHeight); // left accent

  // Load logo/profile picture
  let logoImage;
  try {
    if (profilePicUrl) {
      const res = await axios.get(profilePicUrl, { responseType: "arraybuffer" });
      const buffer = Buffer.from(res.data, "binary");
      logoImage = await loadImage(buffer);
    } else {
      logoImage = await loadImage(path.join(__dirname, "logo.jpg"));
    }
  } catch {
    logoImage = await loadImage(path.join(__dirname, "logo.jpg"));
  }

  // Circle crop logo
  const logoCanvas = createCanvas(logoSize, logoSize);
  const logoCtx = logoCanvas.getContext('2d');
  logoCtx.beginPath();
  logoCtx.arc(logoSize / 2, logoSize / 2, logoSize / 2, 0, Math.PI * 2);
  logoCtx.closePath();
  logoCtx.clip();
  logoCtx.drawImage(logoImage, 0, 0, logoSize, logoSize);

  const logoX = 60;
  const logoY = (canvasHeight - logoSize) / 2;
  ctx.drawImage(logoCanvas, logoX, logoY);

  // Text content
  const title = event === "welcome" ? "Welcome to TEHTARIK STORE" : "Goodbye from TEHTARIK STORE";
  const tag = `@${number}`;
  const info = event === "welcome" ? "We're glad you're here." : "We'll miss you!";

  // Fonts & positioning
  const spacing = 12;
  const textX = logoX + logoSize + 40;
  const maxWidth = canvasWidth - textX - 40;

  // Font fallback
  let fontTitleSize = 44;
  ctx.font = `bold ${fontTitleSize}px DejaVu Sans`;
  while (ctx.measureText(title).width > maxWidth && fontTitleSize > 20) {
    fontTitleSize -= 1;
    ctx.font = `bold ${fontTitleSize}px DejaVu Sans`;
  }

  const fontTagSize = 26;
  const fontInfoSize = 22;
  const totalHeight = fontTitleSize + fontTagSize + fontInfoSize + spacing * 2;
  const textY = (canvasHeight - totalHeight) / 2
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `bold ${fontTitleSize}px DejaVu Sans`;
  ctx.fillText(title, textX, textY + fontTitleSize);

  ctx.font = `${fontTagSize}px DejaVu Sans`;
  ctx.fillStyle = "#C8C8C8";
  ctx.fillText(tag, textX, textY + fontTitleSize + spacing + fontTagSize);

  ctx.font = `${fontInfoSize}px DejaVu Sans`;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(info, textX, textY + fontTitleSize + fontTagSize + spacing * 2 + fontInfoSize);

  return canvas.toBuffer("image/png");
}

dayjs.extend(utc)
dayjs.extend(timezone)
function toCRC16(str) {
  function charCodeAt(str, i) {
    let get = str.substr(i, 1)
    return get.charCodeAt()
  }

  let crc = 0xFFFF;
  let strlen = str.length;
  for (let c = 0; c < strlen; c++) {
    crc ^= charCodeAt(str, c) << 8;
    for (let i = 0; i < 8; i++) {
      if (crc & 0x8000) {
        crc = (crc << 1) ^ 0x1021;
      } else {
        crc = crc << 1;
      }
    }
  }
  hex = crc & 0xFFFF;
  hex = hex.toString(16);
  hex = hex.toUpperCase();
  if (hex.length == 3) {
    hex = "0" + hex;
  }
  return hex;
}

function digit() {
  return Math.floor(Math.random() * 30)
}

async function qrisDinamis(nominal, path) {
  let qris = okeconnect.qrstring

  let qris2 = qris.slice(0, -4);
  let replaceQris = qris2.replace("010211", "010212");
  let pecahQris = replaceQris.split("5802ID");
  let uang = "54" + ("0" + nominal.length).slice(-2) + nominal + "5802ID";

  let output = pecahQris[0] + uang + pecahQris[1] + toCRC16(pecahQris[0] + uang + pecahQris[1])

  await QRCode.toFile(path, output, { margin: 2, scale: 10 })
  return path
}




const addSaldo = (userId, amount, _dir) => {
let position = null
Object.keys(_dir).forEach((x) => {
if (_dir[x].id === userId) {
position = x
}
})
if (position !== null) {
_dir[position].saldo += amount
fs.writeFileSync('./Database/User.json', JSON.stringify(_dir, null, 3))
}
}

const minSaldo = (userId, amount, _dir) => {
let position = null
Object.keys(_dir).forEach((x) => {
if (_dir[x].id === userId) {
position = x
}
})
if (position !== null) {
_dir[position].saldo -= amount
fs.writeFileSync('./Database/User.json', JSON.stringify(_dir, null, 3))
}}

const cekSaldo = (userId, _dir) => {
let position = null
Object.keys(_dir).forEach((x) => {
if (_dir[x].id === userId) {
position = x
}
})
if (position !== null) {
return _dir[position].saldo
} else {
return 0
}}

let config = JSON.parse(fs.readFileSync("./Database/Backup.json", 'utf8'));
let backupInterval;

async function createZip(sourceFolder, outputFilePath) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputFilePath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => resolve());
    archive.on('error', err => reject(err));

    archive.pipe(output);
    archive.glob('**/*', {
      cwd: sourceFolder,
      ignore: ['node_modules/**', '.env', `backup-*.zip`]
    });
    archive.finalize();
  });
}

function startInterval(sock) {
  if (backupInterval) clearInterval(backupInterval);
  console.log(`⏱ Backup setiap ${config.delay} detik`);

  backupInterval = setInterval(() => performBackup(sock), config.delay * 1000);
}

// 📁 Backup dan kirim via WA
async function performBackup(sock) {
  const zipPath = path.join(os.tmpdir(), `backup-${Date.now()}.zip`);
  const folderToBackup = path.resolve(__dirname);
  const waId = global.nomerowner;

  try {
    await createZip(folderToBackup, zipPath);
    const buffer = fs.readFileSync(zipPath);

    await sock.sendMessage(waId, { document: buffer, mimetype: 'application/zip', fileName: path.basename(zipPath) });
    await sock.sendMessage(waId, { text: '✅ Ini backup terbaru!' });

    fs.unlinkSync(zipPath);
  } catch (err) {
    console.error('❌ Gagal backup:', err.message);
    await sock.sendMessage(waId, { text: '❌ Gagal membuat/mengirim backup.' })
  }
}

async function getQrisHistory(token, username) {
  const payload = qs.stringify({
    auth_token: token,
    auth_username: username,
    "requests[qris_history][jumlah]": "",
    "requests[qris_history][jenis]": "masuk",
    "requests[qris_history][page]": 1,
    "requests[qris_history][dari_tanggal]": "",
    "requests[qris_history][ke_tanggal]": "",
    "requests[qris_history][keterangan]": "",
    "requests[0]": "account",
    app_version_name: APP_VERSION_NAME,
    app_version_code: APP_VERSION_CODE,
  app_reg_id: APP_REG_ID,
  })

  try {
    const res = await axios.post(`${BASE_URL}/get`, payload, { headers })
    if (res.data.qris_history.results) {
        return res.data.qris_history.results
        }
    else {
        return false
        }
  } catch (err) {
   
    console.error("❌ Gagal ambil QRIS:", err.response?.data || err.message)
      return false
  }
}

// 🔍 Watch backup.json
function watchConfig(sock) {
  fs.watchFile("./Database/Backup.json", { interval: 1000 }, () => {
    try {
      const newConfig = JSON.parse(fs.readFileSync("./Database/Backup.json", 'utf8'));
      if (newConfig.delay !== config.delay) {
        config = newConfig;
        console.log('🔁 Config berubah. Restart backup interval.');
        startInterval(sock);
      }
    } catch (err) {
      console.error('❌ Gagal parsing config:', err.message);
    }
  });
}


function formatWIB(isoString) {
  const date = new Date(isoString)
  const options = {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric', // Menampilkan tahun (e.g., 2025)
  }
  const timeOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }
  const formattedDate = new Intl.DateTimeFormat('id-ID', options).format(date)
  const formattedTime = new Intl.DateTimeFormat('id-ID', timeOptions).format(date)
  return `${formattedDate} ${formattedTime}`
}

let useCode = {
  isTrue: true
}
let axios = require("axios")
let mmt = require("moment-timezone")
let moment = mmt.tz("Asia/Jakarta")

const chalk = require("chalk")

getGroupAdmins = function(participants) {
let admins = []
for (let i of participants) {
i.admin !== null ? admins.push(i.id) : ''
}
return admins
}

function formatrupiah(nominal) {
  const nom = new Intl.NumberFormat("id", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(nominal)
  return nom
}

const sleep = async (ms) => {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(global.session)
  const tehtarik = await makeWASocket({
    logger: pino({ level: "fatal" }),
    auth: state,
    printQRInTerminal: !useCode.isTrue,
    defaultQueryTimeoutMs: undefined,
    keepAliveIntervalMs: 30000,
    browser: Browsers.macOS("Edge"),
    shouldSyncHistoryMessage: () => false,
    markOnlineOnConnect: false,
    syncFullHistory: false,
    generateHighQualityLinkPreview: true
  })
  if (useCode.isTrue && !tehtarik.authState.creds.registered) {
      useCode = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'isTrue',
          message: 'Gunakan Pairing Code?',
          default: true
        }
      ])
      if (useCode.isTrue) {
        const waNumber = await inquirer.prompt([
         {
           type: "number",
           name: "res",
           message: "Masukkan Nomor Whatsapp Anda:"
         }
         ])
         console.log(waNumber)
         const code = await tehtarik.requestPairingCode(waNumber.res)
         console.log(code)
      } else {
        useCode.isTrue = false
        startBot()
      }
  }
  tehtarik.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "close") {
      const shouldReconnect = lastDisconnect.error?.output.statusCode !== DisconnectReason.loggedOut
      if (shouldReconnect) {
        console.log("Reconnect")
        startBot()
      }
    }
    if (connection === "open") {
      console.log("Terhubung!")
      startInterval(tehtarik)
      watchConfig(tehtarik)
    }
  })
  tehtarik.ev.on("creds.update", saveCreds)
  tehtarik.ev.on('group-participants.update', async (update) => {
    const metadata = await tehtarik.groupMetadata(update.id);
    for (const jid of update.participants) {
      const number = jid.split('@')[0];
      let ppUrl = null;
      try {
        ppUrl = await tehtarik.profilePictureUrl(jid, "image");
      } catch {}

      const event = update.action === 'add' ? "welcome" : "leave";
      const buffer = await generateBanner({ number, profilePicUrl: ppUrl, event });
      const caption = event === "welcome"
        ? `👋 Welcome @${number} to *${metadata.subject}*!`
        : `👋 Goodbye @${number}, take care!`;

      await tehtarik.sendMessage(update.id, {
        image: buffer,
        caption,
        mentions: [jid]
      })
    }
  })
  tehtarik.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0]
    if (!msg.message) return
    function replyText(text) {
      tehtarik.sendMessage(from, {text: text}, {quoted: msg})
    }
    function replyImage(capt, url) {
      tehtarik.sendMessage(from, {image: {url: url}, caption: capt}, {quoted: msg})
    }
    const type = Object.keys(msg.message)[0]
    const { quotedMsg } = msg
    let chats = msg.message.interactiveResponseMessage ? JSON.parse(msg.message.interactiveResponseMessage.nativeFlowResponseMessage.paramsJson).id : (type === 'conversation' && msg.message.conversation) ? msg.message.conversation : (type === 'imageMessage') && msg.message.imageMessage.caption ? msg.message.imageMessage.caption : (type === 'videoMessage') && msg.message.videoMessage.caption ? msg.message.videoMessage.caption : (type === 'extendedTextMessage') && msg.message.extendedTextMessage.text ? msg.message.extendedTextMessage.text : (type === 'buttonsResponseMessage')&& msg.message.buttonsResponseMessage.selectedButtonId ? msg.message.buttonsResponseMessage.selectedButtonId : (type === 'templateButtonReplyMessage') && msg.message.templateButtonReplyMessage.selectedId ? msg.message.templateButtonReplyMessage.selectedId : (type === 'messageContextInfo') ? (msg.message.buttonsResponseMessage?.selectedButtonId || msg.message.listResponseMessage?.singleSelectReply.selectedRowId) : (type == 'listResponseMessage') && msg.message.listResponseMessage.singleSelectReply.selectedRowId ? msg.message.listResponseMessage.singleSelectReply.selectedRowId : ""
        if (chats == undefined) { chats = '' }
   const prefix = /^[°•π÷×¶∆£¢€¥®™✓_=|~!?#$%^&.+-,\/\\©^]/.test(chats) ? chats.match(/^[°•π÷×¶∆£¢€¥®™✓_=|~!?#$%^&.+-,\/\\©^]/gi) : '.'
    const from = msg.key.remoteJid
    const content = JSON.stringify(msg.message)
    const pushName = msg.pushName
    const isGroup = from.endsWith('@g.us')
    const sender = msg.key.fromMe ? (tehtarik.user.id.split(':')[0] + '@s.whatsapp.net' || tehtarik.user.id) : (msg.key.participant || from)
    const senderNumber = sender.split('@')[0]
    const fromMe = msg.key.fromMe
    if (fromMe) return
    const isImage = (type == 'imageMessage')
    const isQuotedMsg = (type == 'extendedTextMessage')
    const isOwner = [global.nomerowner, global.nomerbot].includes(sender) ? true : false
    const isQuotedImage = isQuotedMsg ? content.includes('imageMessage') ? true : false : false
    const command = chats.replace(prefix, "").trim().split(/ +/).shift().toLowerCase()
    const args = chats.trim().split(/ +/).slice(1)
    const text = q = args.join(" ")
    const groupMetadata = isGroup ? await tehtarik.groupMetadata(from) : ''
const groupName = isGroup ? groupMetadata.subject : ''
const groupId = isGroup ? groupMetadata.id : ''
const participants = isGroup ? await groupMetadata.participants : ''
const groupMembers = isGroup ? groupMetadata.participants : ''
const groupAdmins = isGroup ? getGroupAdmins(groupMembers) : ''
const isBotGroupAdmins = groupAdmins.includes(global.nomerbot) || false
const isGroupAdmins = groupAdmins.includes(sender)

    const mentionByTag = type == "extendedTextMessage" && msg.message.extendedTextMessage.contextInfo != null ? msg.message.extendedTextMessage.contextInfo.mentionedJid : []
const mentionByReply = type == "extendedTextMessage" && msg.message.extendedTextMessage.contextInfo != null ? msg.message.extendedTextMessage.contextInfo.participant || "" : ""
const mention = typeof(mentionByTag) == 'string' ? [mentionByTag] : mentionByTag
mention != undefined ? mention.push(mentionByReply) : []
const mentionUser = mention != undefined ? mention.filter(n => n) : []

console.log(chalk.red("[ BOT LOG ]") + chalk.blue(`[ ${sender} ]: `) + chats)

function isExistProduk(kategori, kodeproduk) {
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
  let Data = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[kategori]))
  let boole = false
  Object.keys(Data).forEach((d) => {
    if (Data[d].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      boole = true
    }
  })
  return boole
}

function isRegistered(id) {
  let User = JSON.parse(fs.readFileSync(`./Database/User.json`))
  let g = null
  Object.keys(User).forEach((f) => {
    if (User[f].id === id) g = f
  })
  if (g !== null) return true
  else return false
}

async function sendRegist() {
  await tehtarik.sendMessage(from, {
  text: "Klik tombol dibawah ini untuk mendaftar",
  buttons: [
    {
      buttonId: "daftar",
      buttonText: { displayText: "DAFTAR" },
      type: 1
    }
  ]
})
}

async function sendMenu(text, title, array) {
  await tehtarik.sendMessage(from, {
    text: text,
  buttons: [
    {
    buttonId: 'action',
    buttonText: {
      displayText: 'Tehtarik Store'
    },
    type: 4,
    nativeFlowInfo: {
      name: 'single_select',
      paramsJson: JSON.stringify({
        title: title,
        sections: [
          {
            title: global.namabot,
            rows: array
          },
        ],
      }),
    },
  },
  ],
  headerType: 1,
  viewOnce: true
}, { quoted: msg })
}



switch (command) {
  case 'menu': {
  await tehtarik.sendMessage(from, {
    text: `> Welcome to *${global.namabot}*
> Silahkan klik tombol menu dibawah ini`,
  buttons: [
    {
    buttonId: 'action',
    buttonText: {
      displayText: 'Tehtarik Store'
    },
    type: 4,
    nativeFlowInfo: {
      name: 'single_select',
      paramsJson: JSON.stringify({
        title: 'MENU',
        sections: [
          {
            title: global.namabot,
            rows: [
              {
                title: "[📦] LIST PRODUK",
                id: "listproduk",
                description: "Menampilkan daftar produk"
              },
              {
                title: "[💰] DEPOSIT",
                id: "deposit",
                description: "Deposit saldo user bot"
              },
              {
                title: "[🏆] LEADERBOARD",
                id: "leaderboard",
                description: "Menampilkan leaderboard pengeluaran user"
              },
              {
                title: "[👤] PROFIL",
                id: "profil",
                description: "Menampilkan detail profil-mu"
              },
            ],
          },
        ],
      }),
    },
  },
  ],
  headerType: 1,
  viewOnce: true
}, { quoted: msg })
    break
  }
  
  case 'daftar': {
    if (isRegistered(sender)) return await replyText(alerts.daftar)
    let User = JSON.parse(fs.readFileSync(`./Database/User.json`))
    let dt = {
      id: sender,
      saldo: 0,
      jumlahtransaksi: 0,
      pengeluaran: 0
    }
    User.push(dt)
    fs.writeFileSync(`./Database/User.json`, JSON.stringify(User, null, 3))
    await replyText(`Berhasil mendaftar.`)
    break
  }
  
  case 'listproduk': {
    if (!isRegistered(sender)) return sendRegist()
    let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
    if (Kategori.length === 0) return await replyText(alerts.kategori)
    let dt = []
    let indx = 1
    Object.keys(Kategori).forEach((f) => {
      dt.push({
        title: `[${indx}] ${Kategori[f].replace(".json", "").toUpperCase()}`,
        id: "kategori:" + Kategori[f].replace(".json", ""),
        description: `Daftar produk ${Kategori[f].replace(".json", "").toUpperCase()}`
      })
      indx++
    })
    await sendMenu(`> Silahkan klik tombol dibawah ini untuk melihat daftar kategori produk!`, "LIST", dt)
    break
  }
  
  case 'deposit': {
    if (!isRegistered(sender)) return sendRegist()
    let jumlah = args[0]
    if (!jumlah) return await replyText("Contoh penggunaan:\n`deposit 5000`")
    if (isNaN(jumlah)) return await replyText("Input harus berupa angka.")
    if (jumlah < 100) return await replyText("Minimal deposit adalah Rp100.")
    if (jumlah > 1000000) return await replyText("Maksimal deposit adalah Rp 1.000.000")
    let Unique = require("crypto").randomBytes(6).toString("hex").toUpperCase()
    let fee = digit()
    let totalAmount = Number(jumlah) + Number(fee)
    const startTime = Date.now(); // in ms
const deadline = startTime + 10 * 60 * 1000
    let dd = await qrisDinamis(`${totalAmount}`, `./Database/QR/${sender.split("@")[0]}.jpg`)
    let tex = `*DEPOSIT QRIS*
====================
Deposit ID: ${Unique}
Jumlah: ${formatrupiah(jumlah)}
Fee: ${formatrupiah(fee)}
Total: ${formatrupiah(totalAmount)}
====================
Silahkan scan QRIS diatas sebelum waktu habis yaitu 10 menit`
let msggg = await tehtarik.sendMessage(from, {
  image: fs.readFileSync(dd),
  caption: tex,
  buttons: [
    {
      buttonId: 'bataldeposit',
      buttonText: { displayText: 'BATAL' },
      type: 1
    }
  ],
  headerType: 4 // 4 = image
})
deposituser[sender] = {
  status: true,
  msg: msggg
}
while (deposituser[sender].status) {
  await sleep(10000)
      if (Date.now() >= deadline) {
          await tehtarik.sendMessage(from, { delete: msggg.key })
          deposituser[sender].status = false
        await replyText("QRIS Depositmu telah expired")
      }
      try {
        let response = await getQrisHistory(okeconnect.token, okeconnect.username)
        const validMutasi = response.find(mutasi => {
  const parsedDate = dayjs.tz(mutasi.tanggal, "DD/MM/YYYY HH:mm", "Asia/Jakarta")
  if (!parsedDate.isValid()) return false
  const waktu = parsedDate.valueOf()
  const kredit = parseInt(mutasi.kredit.replace(/\./g, ""), 10) || 0
  console.log("Kredit " + kredit)
            console.log(totalAmount)
  return (
    kredit === Number(totalAmount) &&
    waktu <= timeend &&
    parsedDate.format("YYYY-MM-DD") === dayjs(timeend).tz("Asia/Jakarta").format("YYYY-MM-DD")
  )
})
        console.log(validMutasi)
if (validMutasi) {
  deposituser[sender].status = false
  await tehtarik.sendMessage(from, { delete: msggg.key })
  let User = JSON.parse(fs.readFileSync(`./Database/User.json`))
  addSaldo(sender, Number(jumlah), User)
  await replyText(`✅ Depositmu terkonfirmasi, silahkan cek saldo dengan pilih menu profil.`)
  let txo = `*DEPOSIT LOG*
====================
Deposit ID: ${Unique}
User: ${sender.split("@")[0]}
Jumlah: ${formatrupiah(jumlah)}
Tanggal: ${formatWIB(new Date().toISOString())}
====================`
await tehtarik.sendMessage(global.nomerowner, {text: txo})
}
} catch (err) {
  console.log(err)
}
}
    break
  }
  
  case 'leaderboard': {
    if (!isRegistered(sender)) return sendRegist()
    let User = JSON.parse(fs.readFileSync(`./Database/User.json`))
    User.sort((a, b) => b.pengeluaran - a.pengeluaran)
    const medals = ['🥇', '🥈', '🥉']
    let txt = `*LEADERBOARD*
====================
`
    User.forEach((item, index) => {
    const prefix = `[${medals[index]}]` || `[${index + 1}]`
    txt += `${prefix} ${item.id.split("@")[0]} (${formatrupiah(item.pengeluaran)})\n`
  })
  txt += `====================`
  await replyText(txt)
    break
  }
  
  case 'profil': {
    if (!isRegistered(sender)) return sendRegist()
    let User = JSON.parse(fs.readFileSync(`./Database/User.json`))
    let d = null
    Object.keys(User).forEach((f) => {
      if (User[f].id === sender) d = f
    })
    if (d !== null) {
      await replyText(`*PROFIL*
====================
Nomer: ${sender.split("@")[0]}
Saldo: ${formatrupiah(User[d].saldo)}
Pengeluaran: ${formatrupiah(User[d].pengeluaran)}
Jumlah transaksi: ${User[d].jumlahtransaksi}
====================`)
    }
    break
  }
  
  case 'bataldeposit': {
        if (!isRegistered(sender)) return sendRegist()
        if (!deposituser[sender]) return
        deposituser[sender].status = false
        await tehtarik.sendMessage(from, { delete: deposituser[sender].msg.key })
    await replyText(`Berhasil membatalkan.`)
    break
  }
  
  case 'batal': {
        if (!isRegistered(sender)) return sendRegist()
        if (!usr[sender]) return
        usr[sender].status = "" 
    await replyText(`Berhasil membatalkan.`)
    break
  }
  
  
  
  case 'pakaisaldo': {
    if (!isRegistered(sender)) return sendRegist()
    if (!fs.existsSync("./Database/Trx/" + sender.split("@")[0] + ".json")) return await replyText(`Kamu belum memilih produk apapun!`)
    let Data = JSON.parse(fs.readFileSync("./Database/Trx/" + sender.split("@")[0] + ".json"))
    let User = JSON.parse(fs.readFileSync("./Database/User.json"))
    let Produk = JSON.parse(fs.readFileSync(`./Database/Kategori/${Data.kategori}.json`))
    let d = null
    let stok = 0
    let dat = new Date().toISOString()
    Object.keys(Produk).forEach((j) => {
      if (Produk[j].kode.toLowerCase() === Data.kode.toLowerCase()) d = j
    })
    if (Produk[d].tipe.toLowerCase() === "data") stok = Produk[d].data.length
    else stok = 999
    if (stok < Data.jumlah) return await replyText(`Stok produk tidak mencukupi.`)
    if (cekSaldo(sender, User) < Data.harga) return await replyText(`Saldo kamu tidak mencukupi!`)
    minSaldo(sender, Number(Data.harga), User)
    let ys = null
    Object.keys(User).forEach((dp) => {
      if (User[dp].id === sender) ys = dp
    })
    if (ys !== null) {
      User[ys].pengeluaran += Data.harga
      User[ys].jumlahtransaksi += 1
      fs.writeFileSync(`./Database/User.json`, JSON.stringify(User, null, 3))
    }
    let DataProduk = ""
    await replyText(`Berhasil! Silahkan cek private chat dari bot!`)
    if (Produk[d].tipe.toLowerCase() === "data") {
      for (let i = 0; i < Number(Data.jumlah); i++) {
              DataProduk += Produk[d].data[0] + "\n"
              Produk[d].data.splice(0, 1)
            }
            fs.writeFileSync("./Database/Kategori/" + Data.kategori + ".json", JSON.stringify(Produk, null, 3))
            let txtfile = `<| DETAIL PESANAN |>
${DataProduk}

<| SYARAT DAN KETENTUAN |>
${Produk[d].snk}

//Terimakasih sudah membeli produk di ${global.namabot}`
fs.writeFileSync(`./Database/Txt/${sender.split("@")[0]}.txt`, txtfile)
await tehtarik.sendMessage(sender, {
  document: fs.readFileSync(`./Database/Txt/${sender.split("@")[0]}.txt`),
  mimetype: "text/plain",
  fileName: `${sender.split("@")[0]}-${Data.kode}-${Data.jumlah}.txt`,
  caption: `*DETAIL PESANAN*
====================
Produk: ${Produk[d].nama.toUpperCase()}
Kode: ${Data.kode}
Jumlah: ${Data.jumlah}
Harga: ${formatrupiah(Data.harga)}
Trx ID: ${Data.trxid}
Tanggal: ${formatWIB(dat)}
====================
Silahkan buka file diatas untuk mengambil pesananmu`
})
    } else {
      DataProduk = Produk[d].data[0]
      await tehtarik.sendMessage(sender, {text: `*DETAIL PESANAN*
====================
Produk: ${Produk[d].nama.toUpperCase()}
Kode: ${Data.kode}
Jumlah: ${Data.jumlah}
Harga: ${formatrupiah(Data.harga)}
Trx ID: ${Data.trxid}
Tanggal: ${formatWIB(dat)}
====================
${DataProduk}
---------------------
${Produk[d].snk}`
})
    }
    let log = `*LOG PESANAN*
====================
Trx ID: ${Data.trxid}
Buyer: ${sender.split("@")[0]}
Produk: ${Produk[d].nama.toUpperCase()}
Kode: ${Produk[d].kode}
Jumlah Beli: ${Data.jumlah}
Harga: ${formatrupiah(Data.harga)}
Tanggal: ${formatWIB(dat)}
====================`
await sleep(1000)
await tehtarik.sendMessage(global.nomerowner, {text: log})
    Produk[d].terjual += Data.jumlah
    fs.writeFileSync("./Database/Kategori/" + Data.kategori + ".json", JSON.stringify(Produk, null, 3))
    let dttrx = {
        id: sender,
        nama: Produk[d].nama,
        kode: Produk[d].kode,
        jumlah: Data.jumlah,
        harga: Data.harga,
        tanggal: dat
      }
      let Trx = JSON.parse(fs.readFileSync(`./Database/Trx.json`))
      Trx.push(dttrx)
      fs.writeFileSync(`./Database/Trx.json`, JSON.stringify(Trx, null, 3))
      fs.unlinkSync(`./Database/Trx/${sender.split("@")[0]}.json`)
    break
  }
  case 'pakaiqris': {
    if (!isRegistered(sender)) return sendRegist()
    if (!fs.existsSync("./Database/Trx/" + sender.split("@")[0] + ".json")) return await replyText(`Kamu belum memilih produk apapun!`)
    let Data = JSON.parse(fs.readFileSync("./Database/Trx/" + sender.split("@")[0] + ".json"))
    let User = JSON.parse(fs.readFileSync("./Database/User.json"))
    let Produk = JSON.parse(fs.readFileSync(`./Database/Kategori/${Data.kategori}.json`))
    let d = null
    let stok = 0
    let dat = new Date().toISOString()
    Object.keys(Produk).forEach((j) => {
      if (Produk[j].kode.toLowerCase() === Data.kode.toLowerCase()) d = j
    })
    if (Produk[d].tipe.toLowerCase() === "data") stok = Produk[d].data.length
    else stok = 999
    if (stok < Data.jumlah) return await replyText(`Stok produk tidak mencukupi.`)
    let DataProduk = ""
    let fee = digit()
    let totalAmount = Number(Data.harga) + Number(fee)
    const startTime = Date.now(); // in ms
const deadline = startTime + 10 * 60 * 1000
    let dd = await qrisDinamis(`${totalAmount}`, `./Database/QR/${sender.split("@")[0]}.jpg`)
    let tex = `*PEMBAYARAN QRIS*
====================
Produk: ${Produk[d].nama.toUpperCase()}
Kode: ${Produk[d].kode}
Jumlah Beli: ${Data.jumlah}
Harga: ${formatrupiah(Produk[d].harga*Number(Data.jumlah))}
Fee: ${formatrupiah(fee)}
Total: ${formatrupiah(totalAmount)}
Trx ID: ${Data.trxid}
====================
Silahkan scan QRIS diatas sebelum waktu habis yaitu 10 menit`
let msggg = await tehtarik.sendMessage(from, {
  image: fs.readFileSync(dd),
  caption: tex,
  buttons: [
    {
      buttonId: 'batalbeli',
      buttonText: { displayText: 'BATAL' },
      type: 1
    }
  ],
  headerType: 4 // 4 = image
})
let statusP = false
while (!statusP && fs.existsSync(`./Database/Trx/${sender.split("@")[0]}.json`)) {
  await sleep(10000)
      if (Date.now() >= deadline) {
        statusP = true
          await tehtarik.sendMessage(from, { delete: msggg.key })
          fs.unlinkSync(`./Database/Trx/${sender.split("@")[0]}.json`)
        await replyText("QRIS Pesananmu telah expired")
      }
      try {
        let response = await getQrisHistory(okeconnect.token, okeconnect.username)
        
        const validMutasi = response.find(mutasi => {
  const parsedDate = dayjs.tz(mutasi.tanggal, "DD/MM/YYYY HH:mm", "Asia/Jakarta")
  if (!parsedDate.isValid()) return false
  const waktu = parsedDate.valueOf()
  const kredit = parseInt(mutasi.kredit.replace(/\./g, ""), 10) || 0
  console.log("Kredit " + kredit)
            console.log(totalAmount)
  return (
    kredit === Number(totalAmount) &&
    waktu <= timeend &&
    parsedDate.format("YYYY-MM-DD") === dayjs(timeend).tz("Asia/Jakarta").format("YYYY-MM-DD")
  )
})
        console.log(validMutasi)
if (validMutasi) {
    statusP = true
    await tehtarik.sendMessage(from, { delete: msggg.key })
    let ys = null
    Object.keys(User).forEach((dp) => {
      if (User[dp].id === sender) ys = dp
    })
    if (ys !== null) {
      User[ys].pengeluaran += Data.harga
      User[ys].jumlahtransaksi += 1
      fs.writeFileSync(`./Database/User.json`, JSON.stringify(User, null, 3))
    }
    if (Produk[d].tipe.toLowerCase() === "data") {
      for (let i = 0; i < Number(Data.jumlah); i++) {
              DataProduk += Produk[d].data[0] + "\n"
              Produk[d].data.splice(0, 1)
            }
            fs.writeFileSync("./Database/Kategori/" + Data.kategori + ".json", JSON.stringify(Produk, null, 3))
            let txtfile = `<| DETAIL PESANAN |>
${DataProduk}
<| SYARAT DAN KETENTUAN |>
${Produk[d].snk}

//Terimakasih sudah membeli produk di ${global.namabot}`
fs.writeFileSync(`./Database/Txt/${sender.split("@")[0]}.txt`, txtfile)
await tehtarik.sendMessage(sender, {
  document: fs.readFileSync(`./Database/Txt/${sender.split("@")[0]}.txt`),
  mimetype: "text/plain",
  fileName: `${sender.split("@")[0]}-${Data.kode}-${Data.jumlah}.txt`,
  caption: `*DETAIL PESANAN*
====================
Produk: ${Produk[d].nama.toUpperCase()}
Kode: ${Data.kode}
Jumlah: ${Data.jumlah}
Harga: ${formatrupiah(Data.harga)}
Trx ID: ${Data.trxid}
Tanggal: ${formatWIB(dat)}
====================
Silahkan buka file diatas untuk mengambil pesananmu`
})
    } else {
      DataProduk = Produk[d].data[0]
      await tehtarik.sendMessage(sender, {text: `*DETAIL PESANAN*
====================
Produk: ${Produk[d].nama.toUpperCase()}
Kode: ${Data.kode}
Jumlah: ${Data.jumlah}
Harga: ${formatrupiah(Data.harga)}
Trx ID: ${Data.trxid}
Tanggal: ${formatWIB(dat)}
====================
${DataProduk}
---------------------
${Produk[d].snk}`
})
    }
    let log = `*LOG PESANAN*
====================
Trx ID: ${Data.trxid}
Buyer: ${sender.split("@")[0]}
Produk: ${Produk[d].nama.toUpperCase()}
Kode: ${Produk[d].kode}
Jumlah Beli: ${Data.jumlah}
Harga: ${formatrupiah(Data.harga)}
Tanggal: ${formatWIB(dat)}
====================`
await sleep(1000)
await tehtarik.sendMessage(global.nomerowner, {text: log})
    Produk[d].terjual += Data.jumlah
    fs.writeFileSync("./Database/Kategori/" + Data.kategori + ".json", JSON.stringify(Produk, null, 3))
    let dttrx = {
        id: sender,
        nama: Produk[d].nama,
        kode: Produk[d].kode,
        jumlah: Data.jumlah,
        harga: Data.harga,
        tanggal: dat
      }
      let Trx = JSON.parse(fs.readFileSync(`./Database/Trx.json`))
      Trx.push(dttrx)
      fs.writeFileSync(`./Database/Trx.json`, JSON.stringify(Trx, null, 3))
      fs.unlinkSync(`./Database/Trx/${sender.split("@")[0]}.json`)
        }
      } catch (err) {
        console.log(err)
      }
}
    break
  }
  
  case 'batalbeli': {
        if (!isRegistered(sender)) return sendRegist()
        if (!fs.existsSync(`./Database/Trx/${sender.split("@")[0]}.json`)) return
        fs.unlinkSync(`./Database/Trx/${sender.split("@")[0]}.json`)
    await replyText(`Berhasil membatalkan pesanan.`)
    break
  }
  
  
  
  
//OWNER COMMAND
case 'ownermenu': {
 // if (!isOwner) return
 await tehtarik.sendMessage(from, {
    text: `> Welcome to *${global.namabot}*
> Silahkan klik tombol menu dibawah ini`,
  buttons: [
    {
    buttonId: 'action',
    buttonText: {
      displayText: 'Tehtarik Store'
    },
    type: 4,
    nativeFlowInfo: {
      name: 'single_select',
      paramsJson: JSON.stringify({
        title: 'MENU',
        sections: [
          {
            title: global.namabot,
            rows: [
              {
                title: "[❗] ADD KATEGORI",
                id: "addkategori",
                description: "Tambah kategori produk"
              },
              {
                title: "[❗] DELETE KATEGORI",
                id: "delkategori",
                description: "Hapus kategori produk"
              },
              {
                title: "[❗] RENAME KATEGORI",
                id: "renamekategori",
                description: "Ganti nama kategori produk"
              },
              {
                title: "[❗] ADD PRODUK",
                id: "addproduk",
                description: "Tambah produk"
              },
              {
                title: "[❗] DELETE PRODUK",
                id: "delproduk",
                description: "Hapus produk"
              },
              {
                title: "[❗] ADD STOK",
                id: "addstok",
                description: "Tambah stok produk"
              },
              {
                title: "[❗] EDIT STOK",
                id: "editstok",
                description: "Edit/hapus stok produk"
              },
              {
                title: "[❗] EDIT NAMA",
                id: "editnama",
                description: "Edit nama produk"
              },
              {
                title: "[❗] EDIT KODE",
                id: "editkode",
                description: "Edit kode produk"
              },
              {
                title: "[❗] EDIT HARGA",
                id: "editharga",
                description: "Edit harga produk"
              },
              {
                title: "[❗] EDIT DESKRIPSI",
                id: "editdeskripsi",
                description: "Edit deskripsi produk"
              },
              {
                title: "[❗] EDIT SNK",
                id: "editsnk",
                description: "Edit snk produk"
              },
              {
                title: "[❗] DELETE USER",
                id: "deluser",
                description: "Hapus user"
              },
              {
                title: "[❗] BROADCAST",
                id: "bc",
                description: "Broadcast user"
              },
              {
                title: "[❗] REKAP",
                id: "rekap",
                description: "Rekap transaksi"
              },
              {
                title: "[❗] SET BACKUP",
                id: "setbackup",
                description: "Setting auto backup bot"
              }
            ],
          },
        ],
      }),
    },
  },
  ],
  headerType: 1,
  viewOnce: true
}, { quoted: msg })
  break
}
  case 'addkategori': {
    if (!isOwner) return
    let kt = text
    if (!text) return await replyText("Contoh penggunaan:\n`addkategori Capcut`")
    let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
    let y = null
    Object.keys(Kategori).forEach((g) => {
      if (Kategori[g].replace(".json", "").toLowerCase() === kt.toLowerCase()) {
        y = g
      }
    })
    if (y !== null) return await replyText(`Kategori tersebut sudah ada.`)
    fs.writeFileSync(`./Database/Kategori/${kt.toLowerCase()}.json`, "[]")
    await replyText(`Berhasil menambah kategori *${kt}*`)
    break
  }
  case 'delkategori': {
    if (!isOwner) return
    let kt = text
    if (!text) return await replyText("Contoh penggunaan:\n`delkategori Capcut`")
    let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
    let y = null
    Object.keys(Kategori).forEach((g) => {
      if (Kategori[g].replace(".json", "").toLowerCase() === kt.toLowerCase()) {
        y = g
      }
    })
    if (y === null) return await replyText(`Kategori tersebut tidak ditemukan.`)
    fs.unlinkSync(`./Database/Kategori/${kt.toLowerCase()}.json`)
    await replyText(`Berhasil menghapus kategori *${kt}*`)
    break
  }
  
  case 'renamekategori': {
  if (!isOwner) return
    let kategorilama = text.split("|")[0]
    let kategoribaru = text.split("|")[1]
    if (!kategorilama || !kategoribaru) return await replyText("Contoh penggunaan:\n`renamekategori capcut|capcutnew`")
    let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategorilama.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan.`)
 fs.renameSync("./Database/Kategori/" + kategorilama.toLowerCase() + ".json", "./Database/Kategori/" + kategoribaru.toLowerCase() + ".json")
 await replyText(`Berhasil mengganti nama kategori *${kategorilama.toUpperCase()}* menjadi *${kategoribaru.toUpperCase()}*`)
  break
}
  
  case 'addproduk': {
  if (!isOwner) return
  let kategoriproduk = text.split("|")[0]
  let namaproduk = text.split("|")[1]
  let kodeproduk = text.split("|")[2]
  let hargaproduk = text.split("|")[3]
  let tipeproduk = text.split("|")[4]
  let deskripsiproduk = text.split("|")[5]
  let snk = text.split("|")[6]
  if (!kategoriproduk || !namaproduk || !kodeproduk || !hargaproduk || !tipeproduk || !deskripsiproduk || !snk) return await replyText("Contoh penggunaan:\n`addproduk Netflix|Netflix 1 Bulan|netflix1b|20000|Data|Netflix Untuk 1 Bulan|Harap digunakan sebelum expired`")
  if (isNaN(hargaproduk)) return await replyText("Harga produk harus berupa angka!")
  if (tipeproduk.toLowerCase() !== "data" && tipeproduk.toLowerCase() !== "link") return replyText("Tipe produk harus berupa data atau link!")
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
 if (isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk sudah digunakan!`)
 let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
 let Data = {
   nama: namaproduk,
          kode: kodeproduk.replace(" ", ""),
          harga: Number(hargaproduk),
          tipe: tipeproduk,
          terjual: 0,
          data: [],
          deskripsi: deskripsiproduk,
          snk: snk
 }
 Produk.push(Data)
 fs.writeFileSync("./Database/Kategori/" + Kategori[pos], JSON.stringify(Produk, null, 3))
 await replyText(`Berhasil menambah *${namaproduk}*`)
  break
}
case 'delproduk': {
  if (!isOwner) return
  let kategoriproduk = text.split("|")[0]
  let kodeproduk = text.split("|")[1]
  if (!kategoriproduk || !kodeproduk) return await replyText(`Contoh penggunaan: #delproduk Netflix|netflix1b`)
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
  if (!isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk tidak ditemukan!`)
  let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
  let ps = null
  Object.keys(Produk).forEach((p) => {
    if (Produk[p].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      ps = p
    }
  })
  if (ps !== null) {
  Produk.splice(ps, 1)
  fs.writeFileSync("./Database/Kategori/" + Kategori[pos], JSON.stringify(Produk, null, 3))
  await replyText(`Berhasil menghapus *${kodeproduk}*`)
  }
  break
}
case 'addstok': {
  if (!isOwner) return
  let kategoriproduk = text.split("|")[0]
  let kodeproduk = text.split("|")[1]
  let dataproduk = text.split("|")[2]
  if (!kategoriproduk || !kodeproduk || !dataproduk) return await replyText("Contoh penggunaan:\n`addstok Netflix|netflix1b|email:password`\n`email:password2`\n`dst`")
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
  if (!isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk tidak ditemukan!`)
  let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
  let ps = null
  Object.keys(Produk).forEach((p) => {
    if (Produk[p].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      ps = p
    }
  })
  if (ps !== null) {
    if (Produk[ps].tipe.toLowerCase() === "data") {
      for (let i of dataproduk.split(/[\n\r\s]+/)) {
    Produk[ps].data.push(i)
    }
    fs.writeFileSync("./Database/Kategori/" + Kategori[pos], JSON.stringify(Produk, null, 3))
   await replyText(`Berhasil menambah *${dataproduk.split(/[\n\r\s]+/).length}* stok ke *${kodeproduk.toUpperCase()}*`)
    } else {
      await replyText(`Hanya untuk tipe produk data`)
    }
  }
  break
}
case 'editstok': {
  if (!isOwner) return
  let kategoriproduk = text.split("|")[0]
  let kodeproduk = text.split("|")[1]
  if (!kategoriproduk || !kodeproduk) return await replyText("Contoh penggunaan:\n`editstok Netflix|netflix1b`")
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
  if (!isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk tidak ditemukan!`)
  let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
  let ps = null
  Object.keys(Produk).forEach((p) => {
    if (Produk[p].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      ps = p
    }
  })
  if (ps !== null) {
    let dy = Produk[ps].data
    if (dy.length === 0) return await replyText(`Stok produk kosong.`)
    editstok[sender] = {
    kategori: kategoriproduk,
    kode: kodeproduk
  }
  let dd = ""
Object.keys(dy).forEach((g) => {
  dd += `${dy[g]}\n`
})
let txt = `*EDIT STOK*
====================
Salin data diatas dan kirim kembali ke bot setelah kamu mengedit sesuai keperluanmu!
_Tambahan: Jika kamu ingin menghapus semua stok, cukup kirim kata delete pada sesi editstok_`
await replyText(dd)
await sleep(1000)
await tehtarik.sendMessage(from, {
  text: txt,
  buttons: [
    {
      buttonId: `bataleditstok`,
      buttonText: { displayText: "BATAL" },
      type: 1
    }
  ]
})
  }
  break
}

case 'editnama': {
  if (!isOwner) return
  let kategoriproduk = text.split("|")[0]
  let kodeproduk = text.split("|")[1]
  let namabaruproduk = text.split("|")[2]
  if (!kategoriproduk || !kodeproduk || !namabaruproduk) return await replyText("Contoh penggunaan:\n`editnama Netflix|netflix1b|Netflix 1 Bulan Coy`")
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
  if (!isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk tidak ditemukan!`)
  let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
  let ps = null
  Object.keys(Produk).forEach((p) => {
    if (Produk[p].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      ps = p
    }
  })
  if (ps !== null) {
    Produk[ps].nama = namabaruproduk
    fs.writeFileSync("./Database/Kategori/" + Kategori[pos], JSON.stringify(Produk, null, 3))
    await replyText(`Berhasil mengubah nama produk *${kodeproduk.toUpperCase()}* menjadi *${namabaruproduk.toUpperCase()}*`)
  }
  break
}

case 'editkode': {
  if (!isOwner) return
  let kategoriproduk = text.split("|")[0]
  let kodeproduk = text.split("|")[1]
  let kodebaru = text.split("|")[2]
  if (!kategoriproduk || !kodeproduk || !kodebaru) return await replyText("Contoh penggunaan:\n`editkode Netflix|netflix1b|net1b`")
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
  if (!isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk tidak ditemukan!`)
  let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
  let ps = null
  Object.keys(Produk).forEach((p) => {
    if (Produk[p].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      ps = p
    }
  })
  if (ps !== null) {
    Produk[ps].kode = kodebaru
    fs.writeFileSync("./Database/Kategori/" + Kategori[pos], JSON.stringify(Produk, null, 3))
    await replyText(`Berhasil mengubah kode produk *${kodeproduk.toUpperCase()}* menjadi *${kodebaru.toUpperCase()}*`)
  }
  break
}

case 'editharga': {
  if (!isOwner) return
  let kategoriproduk = text.split("|")[0]
  let kodeproduk = text.split("|")[1]
  let hargabaru = text.split("|")[2]
  if (!kategoriproduk || !kodeproduk || !hargabaru) return await replyText("Contoh penggunaan:\n`editharga Netflix|netflix1b|50000`")
  if (isNaN(hargabaru)) return await replyText(`Harga produk harus berupa angka!`)
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
  if (!isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk tidak ditemukan!`)
  let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
  let ps = null
  Object.keys(Produk).forEach((p) => {
    if (Produk[p].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      ps = p
    }
  })
  if (ps !== null) {
    Produk[ps].harga = Number(hargabaru)
    fs.writeFileSync("./Database/Kategori/" + Kategori[pos], JSON.stringify(Produk, null, 3))
    await replyText(`Berhasil mengubah harga produk *${kodeproduk.toUpperCase()}* menjadi *${formatrupiah(Number(hargabaru))}*`)
  }
  break
}

case 'editdeskripsi': {
  let kategoriproduk = args.split("|")[0]
  let kodeproduk = args.split("|")[1]
  let deskripsibaru = args.split("|")[2]
  if (!kategoriproduk || !kodeproduk || !deskripsibaru) return await replyText("Contoh penggunaan:\n`editdeskripsi Netflix|netflix1b|No deskripsi coy.`")
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
  if (!isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk tidak ditemukan!`)
  let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
  let ps = null
  Object.keys(Produk).forEach((p) => {
    if (Produk[p].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      ps = p
    }
  })
  if (ps !== null) {
    Produk[ps].deskripsi = deskripsibaru
    fs.writeFileSync("./Database/Kategori/" + Kategori[pos], JSON.stringify(Produk, null, 3))
    await replyText(`Berhasil mengubah deskripsi produk *${kodeproduk.toUpperCase()}* menjadi *${deskripsibaru}*`)
  }
  break
}

case 'editsnk': {
  if (!isOwner) return
  let kategoriproduk = args.split("|")[0]
  let kodeproduk = args.split("|")[1]
  let catatanbaru = args.split("|")[2]
  if (!kategoriproduk || !kodeproduk || !catatanbaru) return await replyText("Contoh penggunaan:\n`editcatatan Netflix|netflix1b|Harap digunakan, jangan dianggurin")
  let pos = null
  let Kategori = fs.readdirSync("./Database/Kategori/").filter(file => file.endsWith(".json"))
 Object.keys(Kategori).forEach((k) => {
   if (Kategori[k].replace(".json", "").toLowerCase() === kategoriproduk.toLowerCase()) {
     pos = k
   }
 })
 if (pos === null) return await replyText(`Kategori produk tidak ditemukan!`)
  if (!isExistProduk(pos, kodeproduk)) return await replyText(`Kode produk tidak ditemukan!`)
  let Produk = JSON.parse(fs.readFileSync("./Database/Kategori/" + Kategori[pos]))
  let ps = null
  Object.keys(Produk).forEach((p) => {
    if (Produk[p].kode.toLowerCase() === kodeproduk.toLowerCase()) {
      ps = p
    }
  })
  if (ps !== null) {
    Produk[ps].snk = catatanbaru
    fs.writeFileSync("./Database/Kategori/" + Kategori[pos], JSON.stringify(Produk, null, 3))
    await replyText(`Berhasil mengubah catatan produk *${kodeproduk.toUpperCase()}* menjadi *${catatanbaru}*`)
  }
  break
}

case 'deleteuser': {
  if (!isOwner) return
  let nomor = text
  if (!nomor) return await replyText("Contoh penggunaan:\n`deleteuser 628483938`")
  nomor = nomor.replace("@s.whatsapp.net", "").trim()
  let User = JSON.parse(fs.readFileSync(`./Database/User.json`))
  let f = null
  Object.keys(User).forEach((c) => {
    if (User[c].id === nomor + "@s.whatsapp.net") f = c
  })
  if (f !== null) {
    User.splice(f, 1)
    fs.writeFileSync(`./Database/User.json`, JSON.stringify(User, null, 3))
    await replyText(`Berhasil menghapus user *${nomor}*`)
  } else {
    await replyText(`User tidak ditemukan!`)
  }
  break
}

case 'bc': {
  if (!isOwner) return
  if (!text) return await replyText("Contoh penggunaan:\n`bc Halo Ges`")
  let User = JSON.parse(fs.readFileSync("./Database/User.json"))
let i = 0
let g = await tehtarik.sendMessage(from, { text: `⏳ Sedang mengirim pesan... (${i}/${User.length})`})
while (i < User.length) {
  await tehtarik.sendMessage(User[i].id, { text: `📢 *BROADCAST*

${text}`})
i++
let ed = await tehtarik.sendMessage(from, {
  text: `⏳ Sedang mengirim pesan... (${i}/${User.length})`,
  edit: g.key
})
if (i === User.length) {
await tehtarik.sendMessage(from, {
  text: `✅ Berhasil mengirim semua pesan broadcast!`,
  edit: ed.key
})
}
}
  break
}

case 'rekap': {
  if (!isOwner) return
  let data = JSON.parse(fs.readFileSync(`./Database/Trx.json`))
    const tahunList = [...new Set(data
      .filter(d => d.id === sender)
      .map(d => new Date(d.tanggal).getFullYear()))]
    const rows = tahunList.map(tahun => ({
      title: `TAHUN ${tahun}`,
      id: `tahun:${tahun}`,
      description: `Lihat transaksi tahun ${tahun}`
    }))
    await tehtarik.sendMessage(sender, {
      text: 'Silakan pilih tahun:',
      buttons: [{
        buttonId: 'pilih_tahun',
        buttonText: { displayText: 'Pilih Tahun' },
        type: 4,
        nativeFlowInfo: {
          name: 'single_select',
          paramsJson: JSON.stringify({
            title: 'TAHUN TRANSAKSI',
            sections: [{
              title: 'TEHTARIK STORE',
              rows
            }]
          })
        }
      }],
      headerType: 1,
      viewOnce: true
    }, { quoted: msg })
    break
  }

case 'setbackup': {
  if (!isOwner) return
  if (!text) return await replyText("Contoh penggunaan:\n`setbackup 300 (Detik)`")
  if (isNaN(text)) return await replyText(`Harus berupa angka!`)
  if (Number(text) < 30) return await replyText(`Minimal 30 detik.`)
  let Backup = JSON.parse(fs.readFileSync(`./Database/Backup.json`))
  Backup.delay = Number(text)
  fs.writeFileSync(`./Database/Backup.json`, JSON.stringify(Backup, null, 3))
  await replyText(`Berhasil mengubah delay auto backup menjadi *${text}* detik`)
  break
}


case 'bataleditstok': {
  if (!isOwner) return
  if (!editstok[sender]) return
  editstok[sender] = null
  await replyText(`Berhasil membatalkan.`)
}
  
}




// RESPON WITHOUT CMD

if (chats.startsWith("kategori:")) {
  if (!isRegistered(sender)) return sendRegist()
  let kategori = chats.split("kategori:")[1]
  if (!fs.existsSync(`./Database/Kategori/${kategori}.json`)) return await replyText(`Kategori tidak ditemukan, mungkin sudah dihapus/diganti.`)
  let Produk = JSON.parse(fs.readFileSync(`./Database/Kategori/${kategori}.json`))
  if (Produk.length === 0) return await replyText(`Produk kategori ini kosong.`)
  let ar = []
  Object.keys(Produk).forEach((f) => {
    ar.push({
      title: Produk[f].nama.toUpperCase(),
      id: `produk:${kategori}:${Produk[f].kode}`,
      description: `Kode: ${Produk[f].kode.toUpperCase()}`
    })
  })
  await sendMenu("> Silahkan klik tombol dibawah ini untuk melihat daftar produk", "LIST", ar)
}

if (chats.startsWith("produk:")) {
  if (!isRegistered(sender)) return sendRegist()
  let kategori = chats.split(":")[1]
  let kode = chats.split(":")[2]
  if (!fs.existsSync(`./Database/Kategori/${kategori}.json`)) return await replyText(`Produk/kategori mungkin sudah dihapus.`)
  let Produk = JSON.parse(fs.readFileSync(`./Database/Kategori/${kategori}.json`))
  let d = null
  Object.keys(Produk).forEach((f) => {
    if (Produk[f].kode.toLowerCase() === kode.toLowerCase()) d = f
  })
  if (d === null) return await replyText(`Produk tidak ditemukan.`)
  let stok = 0
  if (Produk[d].tipe.toLowerCase() === "data") stok = Produk[d].data.length
  if (Produk[d].tipe.toLowerCase() === "link") stok = 999
  await tehtarik.sendMessage(from, {
  text: `*${Produk[d].nama.toUpperCase()}*
====================
Kode: ${Produk[d].kode}
Harga: ${formatrupiah(Produk[d].harga)}
Stok: ${stok}
Terjual: ${Produk[d].terjual}
Deskripsi: ${Produk[d].deskripsi}
====================`,
  buttons: [
    {
      buttonId: `beli:${kategori}:${kode}`,
      buttonText: { displayText: "BELI" },
      type: 1
    }
  ]
})
}
if (chats.startsWith("beli:")) {
  if (!isRegistered(sender)) return sendRegist()
  let kategori = chats.split(":")[1]
  let kode = chats.split(":")[2]
  if (!fs.existsSync(`./Database/Kategori/${kategori}.json`)) return await replyText(`Produk/kategori mungkin sudah dihapus.`)
  let Produk = JSON.parse(fs.readFileSync(`./Database/Kategori/${kategori}.json`))
  let d = null
  Object.keys(Produk).forEach((f) => {
    if (Produk[f].kode.toLowerCase() === kode.toLowerCase()) d = f
  })
  if (d === null) return await replyText(`Produk tidak ditemukan.`)
  await tehtarik.sendMessage(from, {
  text: `Silahkan input jumlah pembelian.`,
  buttons: [
    {
      buttonId: `batal`,
      buttonText: { displayText: "BATAL" },
      type: 1
    }
  ]
})
usr[sender] = {
  status: "waiting",
  kategori: kategori,
  kode: kode
}
}

if (usr[sender] && usr[sender].status === "waiting") {
  if (!isRegistered(sender)) return sendRegist()
  console.log(usr[sender])
  let jumlah = chats
  if (jumlah.toLowerCase() === "batal" || jumlah.startsWith("beli:")) return
  if (isNaN(jumlah)) return await replyText(`Jumlah pembelian harus berupa angka.`)
  if (Number(jumlah) < 1) return await replyText(`Minimal pembelian adalah 1.`)
  let Produk = JSON.parse(fs.readFileSync(`./Database/Kategori/${usr[sender].kategori}.json`))
  let fd = null
  let stok = 0
  Object.keys(Produk).forEach((g) => {
    if (Produk[g].kode.toLowerCase() === usr[sender].kode.toLowerCase()) fd = g
  })
  if (fd === null) return await replyText(`Produk tidak ditemukan, mungkin sudah diganti/dihapus.`)
  if (Produk[fd].tipe.toLowerCase() === "data") {
    stok = Produk[fd].data.length
  } else {
    stok = 999
  }
  if (Number(jumlah) > stok) {
    await replyText(`Stok produk tidak mencukupi.`)
    usr[sender].status = ""
  }
  let data = {
    id: sender,
    kategori: usr[sender].kategori,
    kode: usr[sender].kode,
    jumlah: Number(jumlah),
    harga: Number(Produk[fd].harga)*Number(jumlah),
    trxid: require("crypto").randomBytes(6).toString("hex").toUpperCase()
  }
  fs.writeFileSync(`./Database/Trx/${sender.split("@")[0]}.json`, JSON.stringify(data, null, 2))
  usr[sender] = null
  await tehtarik.sendMessage(from, {
  text: `*DETAIL PESANAN*
====================
Produk: ${Produk[fd].nama.toUpperCase()}
Kode: ${Produk[fd].kode}
Jumlah Beli: ${jumlah}
Harga: ${formatrupiah(Produk[fd].harga*Number(jumlah))}
Trx ID: ${data.trxid}
====================
Silahkan pilih metode pembayaran dibawah ini untuk melanjutkan`,
  buttons: [
    {
      buttonId: `pakaisaldo`,
      buttonText: { displayText: "SALDO" },
      type: 1
    },
    {
      buttonId: `pakaiqris`,
      buttonText: { displayText: "QRIS" },
      type: 1
    },
  ]
})
}

if (editstok[sender]) {
  if (command === "editstok") return
  let data = chats.split(/[\n\r\s]+/)
  if (fs.existsSync(`./Database/Kategori/${editstok[sender].kategori}.json`)) {
    let Produk = JSON.parse(fs.readFileSync(`./Database/Kategori/${editstok[sender].kategori}.json`))
    let f = null
    Object.keys(Produk).forEach((g) => {
    if (Produk[g].kode.toLowerCase() === editstok[sender].kode.toLowerCase()) f = g
  })
  if (f !== null) {
    if (data[0].startsWith("delete")) {
      Produk[f].data = []
      fs.writeFileSync(`./Database/Kategori/${editstok[sender].kategori}.json`, JSON.stringify(Produk, null, 2))
    await replyText(`Berhasil menghapus stok produk *${editstok[sender].kode.toUpperCase()}*`)
    } else {
    Produk[f].data = []
    Object.keys(data).forEach((s) => {
      Produk[f].data.push(data[s])
    })
    fs.writeFileSync(`./Database/Kategori/${editstok[sender].kategori}.json`, JSON.stringify(Produk, null, 2))
    await replyText(`Berhasil mengedit stok produk *${editstok[sender].kode.toUpperCase()}*`)
  }
    editstok[sender] = null
  }
  }
}

if (chats.startsWith('tahun:')) {
  if (!isOwner) return
  let data = JSON.parse(fs.readFileSync(`./Database/Trx.json`))
    const tahun = chats.split(':')[1]
    const bulanSet = new Set(
      data.filter(d =>
        new Date(d.tanggal).getFullYear() == tahun &&
        d.id === sender
      ).map(d => new Date(d.tanggal).toLocaleString('id-ID', { month: 'long' }))
    )

    const rows = [...bulanSet].map(bulan => ({
      title: `BULAN ${bulan.toUpperCase()}`,
      id: `bulan:${tahun}:${bulan}`,
      description: `Lihat transaksi bulan ${bulan}`
    }))

    await tehtarik.sendMessage(sender, {
      text: `Pilih bulan dari tahun ${tahun}:`,
      buttons: [{
        buttonId: 'pilih_bulan',
        buttonText: { displayText: 'Pilih Bulan' },
        type: 4,
        nativeFlowInfo: {
          name: 'single_select',
          paramsJson: JSON.stringify({
            title: `BULAN ${tahun}`,
            sections: [{
              title: 'Tehtarik Store',
              rows
            }]
          })
        }
      }],
      headerType: 1,
      viewOnce: true
    }, { quoted: msg })
  }

  // STEP 3: id bulan dipilih → tampilkan rekap
  if (chats.startsWith('bulan:')) {
    if (!isOwner) return
    let data = JSON.parse(fs.readFileSync(`./Database/Trx.json`))
    const [, tahun, bulan] = chats.split(':')

    const transaksi = data.filter(d => {
      const t = new Date(d.tanggal)
      return (
        t.getFullYear() == tahun &&
        t.toLocaleString('id-ID', { month: 'long' }) === bulan &&
        d.id === sender
      )
    })

    if (transaksi.length === 0) {
      return await tehtarik.sendMessage(sender, { text: '❌ Tidak ada transaksi ditemukan di bulan itu.' }, { quoted: msg })
    }

    let teks = `📊 *REKAP ${bulan.toUpperCase()} ${tahun}*\n====================\n`
    let total = 0
    const perHari = {}

    transaksi.forEach(t => {
      const hari = new Date(t.tanggal).toLocaleDateString('id-ID', {
        day: '2-digit', month: 'long', year: 'numeric'
      })
      if (!perHari[hari]) perHari[hari] = []
      perHari[hari].push(t)
    })

    for (const hari in perHari) {
      teks += `📅 *${hari}*\n`
      let subtotal = 0

      perHari[hari].forEach((item, i) => {
        const jumlah = item.jumlah * item.harga
        subtotal += jumlah
        teks += `  ${i + 1}. ${item.nama} (${item.kode}) x${item.jumlah} = Rp${jumlah}\n`
      })

      teks += `  💰 Total Hari: Rp${subtotal}\n\n`
      total += subtotal
    }

    teks += `====================\n🧾 *Total Bulan ${bulan}: Rp${total}*`

    await tehtarik.sendMessage(sender, { text: teks }, { quoted: msg })
  }

  })
}
startBot()
