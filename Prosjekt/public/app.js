{\rtf1\ansi\ansicpg1252\cocoartf2822
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fswiss\fcharset0 Helvetica;}
{\colortbl;\red255\green255\blue255;}
{\*\expandedcolortbl;;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\pard\tx720\tx1440\tx2160\tx2880\tx3600\tx4320\tx5040\tx5760\tx6480\tx7200\tx7920\tx8640\pardirnatural\partightenfactor0

\f0\fs24 \cf0 let sessionId = null;\
let questionCount = 0;\
const MAX = 8;\
\
const chat = document.getElementById("chat");\
const progress = document.getElementById("progress");\
const inputEl = document.getElementById("user-input");\
const sendBtn = document.getElementById("send-btn");\
\
// Helper to append messages\
function append(role, text) \{\
  const div = document.createElement("div");\
  div.className = "msg " + role;\
  div.innerText = text;\
  chat.appendChild(div);\
  chat.scrollTop = chat.scrollHeight;\
\}\
\
// Start a new session immediately\
startSession();\
\
async function startSession() \{\
  try \{\
    const resp = await fetch("/api/start-session", \{ method: "POST" \});\
    const json = await resp.json();\
\
    sessionId = json.sessionId;\
    append("assistant", json.question);\
\
    questionCount = 1;\
    progress.innerText = `Sp\'f8rsm\'e5l $\{questionCount\}/$\{MAX\}`;\
  \} catch (err) \{\
    alert("Kunne ikke starte samtalen.");\
    console.error(err);\
  \}\
\}\
\
sendBtn.addEventListener("click", handleSend);\
inputEl.addEventListener("keydown", (e) => \{\
  if (e.key === "Enter") handleSend();\
\});\
\
async function handleSend() \{\
  const text = inputEl.value.trim();\
  if (!text) return;\
\
  append("user", text);\
  inputEl.value = "";\
  inputEl.disabled = true;\
  sendBtn.disabled = true;\
\
  try \{\
    const resp = await fetch("/api/next", \{\
      method: "POST",\
      headers: \{ "Content-Type": "application/json" \},\
      body: JSON.stringify(\{ sessionId, answer: text \})\
    \});\
\
    const json = await resp.json();\
\
    if (json.done) \{\
      append("assistant", "Takk! Intervjuet er ferdig. Her er kort oppsummering:");\
      append("assistant", json.summary);\
      progress.innerText = "Ferdig";\
      inputEl.disabled = true;\
      sendBtn.disabled = true;\
      return;\
    \}\
\
    append("assistant", json.question);\
    questionCount++;\
    progress.innerText = `Sp\'f8rsm\'e5l $\{questionCount\}/$\{MAX\}`;\
\
  \} catch (err) \{\
    alert("Kommunikasjonsfeil.");\
    console.error(err);\
  \}\
\
  inputEl.disabled = false;\
  sendBtn.disabled = false;\
  inputEl.focus();\
\}\
\
// Doctor login\
document.getElementById("doc-login").onclick = async () => \{\
  const pass = document.getElementById("doc-pass").value.trim();\
  if (!pass) return alert("Skriv inn passord.");\
\
  try \{\
    const resp = await fetch("/api/doctor-login", \{\
      method: "POST",\
      headers: \{ "Content-Type": "application/json" \},\
      body: JSON.stringify(\{ password: pass \})\
    \});\
\
    if (!resp.ok) return alert("Feil passord.");\
\
    const json = await resp.json();\
    const token = json.token;\
    localStorage.setItem("doc_token", token);\
\
    loadReports(token);\
  \} catch (err) \{\
    alert("Innlogging feilet.");\
  \}\
\};\
\
async function loadReports(token) \{\
  const resp = await fetch("/api/reports", \{\
    headers: \{ Authorization: "Bearer " + token \}\
  \});\
  const json = await resp.json();\
\
  const area = document.getElementById("reports-area");\
  const container = document.getElementById("reports-list");\
  area.style.display = "block";\
  container.innerHTML = "";\
\
  (json.reports || []).forEach((r) => \{\
    const div = document.createElement("div");\
    div.style.padding = "10px";\
    div.style.background = "#f3f3f3";\
    div.style.margin = "10px 0";\
    div.style.borderRadius = "8px";\
\
    div.innerHTML = `\
      <b>ID:</b> $\{r.id\}<br>\
      <i>$\{r.created_at\}</i><br><br>\
      <b>Oppsummering:</b>\
      <pre>$\{r.summary\}</pre>\
    `;\
\
    container.appendChild(div);\
  \});\
\}\
}