#!/usr/bin/env node
/**
 * 刷新内置开奖快照 src/data/history.json（双色球 / 大乐透 各 600 期）
 * 数据来源：中国福利彩票官网接口（双色球）、中国体彩网接口（大乐透）
 *
 * 用法：npm run refresh:data
 */
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'src/data/history.json')
const SIZE = 600

const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'

async function getJson(url, headers) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15000)
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

async function fetchSSQ() {
  const out = []
  const seen = new Set()
  for (let page = 1; page <= 20 && out.length < SIZE; page++) {
    const url = `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=ssq&issueCount=&issueStart=&issueEnd=&dayStart=&dayEnd=&pageNo=${page}&pageSize=100&week=&systemType=PC`
    const d = await getJson(url, { 'User-Agent': UA, Referer: 'https://www.cwl.gov.cn/' })
    const list = d?.result ?? []
    if (!list.length) break
    for (const it of list) {
      const no = String(it.code)
      if (seen.has(no)) continue
      seen.add(no)
      out.push({
        no,
        date: String(it.date).slice(0, 10),
        red: String(it.red).split(',').map(Number).sort((a, b) => a - b),
        blue: Number(it.blue),
      })
      if (out.length >= SIZE) break
    }
  }
  return out
}

async function fetchDLT() {
  const out = []
  const seen = new Set()
  for (let page = 1; page <= 20 && out.length < SIZE; page++) {
    const url = `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=85&provinceId=0&pageSize=100&isVerify=1&pageNo=${page}&termLimits=0`
    const d = await getJson(url, { 'User-Agent': UA, Referer: 'https://www.lottery.gov.cn/', Accept: 'application/json' })
    const list = d?.value?.list ?? []
    if (!list.length) break
    for (const it of list) {
      const no = String(it.lotteryDrawNum)
      if (seen.has(no)) continue
      seen.add(no)
      const nums = String(it.lotteryDrawResult).trim().split(/\s+/).map(Number)
      if (nums.length < 7 || nums.some(Number.isNaN)) continue
      out.push({
        no,
        date: String(it.lotteryDrawTime).slice(0, 10),
        front: nums.slice(0, 5).sort((a, b) => a - b),
        back: nums.slice(5, 7).sort((a, b) => a - b),
      })
      if (out.length >= SIZE) break
    }
  }
  return out
}

function sortDesc(list) {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no))
}

function validate(name, list, kind) {
  if (list.length < SIZE) throw new Error(`${name} 仅获取到 ${list.length} 期，少于 ${SIZE}`)
  for (const d of list) {
    if (kind === 'ssq') {
      if (d.red.length !== 6 || d.red.some(n => !Number.isInteger(n) || n < 1 || n > 33)) throw new Error(`${name} ${d.no} 红球非法`)
      if (!Number.isInteger(d.blue) || d.blue < 1 || d.blue > 16) throw new Error(`${name} ${d.no} 蓝球非法`)
    } else {
      if (d.front.length !== 5 || d.front.some(n => !Number.isInteger(n) || n < 1 || n > 35)) throw new Error(`${name} ${d.no} 前区非法`)
      if (d.back.length !== 2 || d.back.some(n => !Number.isInteger(n) || n < 1 || n > 12)) throw new Error(`${name} ${d.no} 后区非法`)
    }
  }
}

const [ssqRaw, dltRaw] = await Promise.all([fetchSSQ(), fetchDLT()])
const ssq = sortDesc(ssqRaw)
const dlt = sortDesc(dltRaw)
validate('双色球', ssq, 'ssq')
validate('大乐透', dlt, 'dlt')

const now = new Date()
const pad = n => String(n).padStart(2, '0')
const updatedAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
const data = { updatedAt, ssq: ssq.slice(0, SIZE), dlt: dlt.slice(0, SIZE) }
await writeFile(OUT, JSON.stringify(data), 'utf8')
console.log(`已更新 ${path.relative(ROOT, OUT)}`)
console.log(`  双色球 ${data.ssq.length} 期，最新 ${data.ssq[0].no}（${data.ssq[0].date}）`)
console.log(`  大乐透 ${data.dlt.length} 期，最新 ${data.dlt[0].no}（${data.dlt[0].date}）`)
