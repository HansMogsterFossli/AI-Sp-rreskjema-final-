{\rtf1\ansi\ansicpg1252\cocoartf2822
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fswiss\fcharset0 Helvetica;}
{\colortbl;\red255\green255\blue255;}
{\*\expandedcolortbl;;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\pard\tx720\tx1440\tx2160\tx2880\tx3600\tx4320\tx5040\tx5760\tx6480\tx7200\tx7920\tx8640\pardirnatural\partightenfactor0

\f0\fs24 \cf0 import express from "express";\
import OpenAI from "openai";\
import fs from "fs";\
import path from "path";\
import crypto from "crypto";\
\
const app = express();\
app.use(express.json());\
app.use(express.static("public"));\
\
const PORT = process.env.PORT || 10000;\
const OPENAI_KEY = process.env.OPENAI_API_KEY || "";\
const DOCTOR_PASSWORD = process.env.DOCTOR_PASSWORD || "kr\'f8llhatt";\
\
// Warn if missing key\
if (!OPENAI_KEY) \{\
  console.warn("\uc0\u9888 \u65039  Warning: OPENAI_API_KEY not set \'97 AI responses will fail until set.");\
\}\
\
const client = new OpenAI(\{ apiKey: OPENAI_KEY \});\
\
// ---- DATABASE FILE ---- //\
const DATA_FILE = path.join(process.cwd(), "data.json");\
if (!fs.existsSync(DATA_FILE)) \{\
  fs.writeFileSync(DATA_FILE, JSON.stringify(\{ reports: [], sessions: \{\} \}, null, 2));\
\}\
\
function readDb() \{\
  return JSON.parse(fs.readFileSync(DATA_FILE));\
\}\
function writeDb(db) \{\
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));\
\}\
\
// Save report\
function saveReport(report) \{\
  const db = readDb();\
  db.reports.push(report);\
  writeDb(db);\
\}\
\
// Save / load chat session\
function saveSession(id, session) \{\
  const db = readDb();\
  db.sessions[id] = session;\
  writeDb(db);\
\}\
function loadSession(id) \{\
  return readDb().sessions[id] || null;\
\}\
\
function genId() \{\
  return crypto.randomBytes(8).toString("hex");\
\}\
\
// ---- QUESTIONS SCHEMA ---- //\
const QUESTIONS = JSON.parse(fs.readFileSync(path.join(process.cwd(), "questions.json")));\
\
// ---- START SESSION ---- //\
app.post("/api/start-session", async (req, res) => \{\
  const sessionId = genId();\
  const firstQuestion = "Hei! Hva plager deg i dag? Beskriv kort.";\
\
  const session = \{\
    id: sessionId,\
    created_at: new Date().toISOString(),\
    answers: [],\
    messages: [\
      \{\
        role: "system",\
        content:\
          "Du er en klinisk assistent. Start med et \'e5pent sp\'f8rsm\'e5l om pasientens plager. Deretter still ett sp\'f8rsm\'e5l om gangen basert p\'e5 \'d8rebro short-form. Svar alltid p\'e5 norsk."\
      \},\
      \{ role: "assistant", content: firstQuestion \}\
    ]\
  \};\
\
  saveSession(sessionId, session);\
  res.json(\{ sessionId, question: firstQuestion \});\
\});\
\
// ---- NEXT ANSWER ---- //\
app.post("/api/next", async (req, res) => \{\
  try \{\
    const \{ sessionId, answer \} = req.body;\
    const session = loadSession(sessionId);\
    if (!session) return res.status(404).json(\{ error: "Unknown session" \});\
\
    // Add user answer\
    session.answers.push(\{ answer, at: new Date().toISOString() \});\
    session.messages.push(\{ role: "user", content: answer \});\
\
    const MAX = 8;\
\
    // If enough answers \'97 summarize and finish\
    if (session.answers.length >= MAX) \{\
      const summaryPrompt = `\
Lag en kort medisinsk oppsummering (maks 4 setninger) basert p\'e5 denne samtalen:\
$\{JSON.stringify(session.messages)\}\
Inkluder:\
- Kort beskrivelser av plager\
- Risiko (lav / moderat / h\'f8y)\
- 2 anbefalinger for videre h\'e5ndtering\
Skriv p\'e5 norsk.\
`;\
\
      const summaryResponse = await client.chat.completions.create(\{\
        model: "gpt-4o-mini",\
        messages: [\{ role: "user", content: summaryPrompt \}],\
        max_tokens: 300\
      \});\
\
      const summary = summaryResponse.choices[0].message.content;\
\
      const report = \{\
        id: genId(),\
        created_at: new Date().toISOString(),\
        sessionId,\
        messages: session.messages,\
        summary\
      \};\
\
      saveReport(report);\
\
      // Delete session\
      const db = readDb();\
      delete db.sessions[sessionId];\
      writeDb(db);\
\
      return res.json(\{ done: true, summary, reportId: report.id \});\
    \}\
\
    // Otherwise: generate next question\
    const aiPrompt = `\
Du er en klinisk beslutningsst\'f8tte. Basert p\'e5 pasientens siste svar og \'d8rebro-kortskjemaet,\
generer ett (1) kort, presist oppf\'f8lgingssp\'f8rsm\'e5l p\'e5 norsk.\
\
\'d8rebro-items:\
$\{JSON.stringify(QUESTIONS.items.map(i => i.text))\}\
`;\
\
    const response = await client.chat.completions.create(\{\
      model: "gpt-4o-mini",\
      messages: [\
        ...session.messages,\
        \{ role: "assistant", content: aiPrompt \}\
      ],\
      max_tokens: 150\
    \});\
\
    const nextQ = response.choices[0].message.content;\
    session.messages.push(\{ role: "assistant", content: nextQ \});\
    saveSession(sessionId, session);\
\
    res.json(\{ done: false, question: nextQ \});\
  \} catch (err) \{\
    console.error(err);\
    res.status(500).json(\{ error: "AI error", details: err.toString() \});\
  \}\
\});\
\
// ---- DOCTOR LOGIN ---- //\
app.post("/api/doctor-login", (req, res) => \{\
  const \{ password \} = req.body;\
  if (password !== DOCTOR_PASSWORD)\
    return res.status(401).json(\{ error: "Invalid password" \});\
\
  const token = Buffer.from(password + ":" + Date.now()).toString("base64");\
  res.json(\{ token \});\
\});\
\
// ---- LIST REPORTS ---- //\
app.get("/api/reports", (req, res) => \{\
  const auth = req.headers.authorization || "";\
  if (!auth.startsWith("Bearer "))\
    return res.status(401).json(\{ error: "Missing token" \});\
\
  const token = auth.split(" ")[1];\
  const decoded = Buffer.from(token, "base64").toString("utf8");\
\
  if (!decoded.startsWith(DOCTOR_PASSWORD))\
    return res.status(401).json(\{ error: "Invalid token" \});\
\
  const db = readDb();\
  res.json(\{ reports: db.reports || [] \});\
\});\
\
// ---- START SERVER ---- //\
app.listen(PORT, () => console.log("\uc0\u55357 \u56960  Server running on port " + PORT));\
}