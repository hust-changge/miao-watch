'use strict'

// All combat is defined in seconds and fractions of the sea, independent of the screen layout.
const PORTS = [
  {
    name: '晴风港',
    sea: 'bay',
    label: '初航',
    info: '守住五波鼠船，击退独眼船长。',
    hp: 1,
    speed: 1,
    damage: 1
  },
  {
    name: '落霞湾',
    sea: 'dusk',
    label: '进阶',
    info: '涨潮时敌船加速，留好锦鲤反击。',
    hp: 1.16,
    speed: 1.05,
    damage: 1.08
  },
  {
    name: '星灯岛',
    sea: 'night',
    label: '挑战',
    info: '护航船队结伴来袭，船长会呼叫援军。',
    hp: 1.32,
    speed: 1.1,
    damage: 1.15
  },
  {
    name: '无尽远航',
    sea: 'night',
    label: '无尽',
    info: '每五波换一片海，看看你能守到第几波。',
    hp: 1.12,
    speed: 1.04,
    damage: 1.05
  }
]

const FOES = [
  { name: '划桨鼠', hp: 18, speed: 0.09, hit: 15, score: 100, size: 53, tip: '直奔港口。弓手就能对付它。' },
  { name: '飞梭鼠', hp: 11, speed: 0.164, hit: 11, score: 135, size: 49, tip: '快艇冲得飞快，优先拦下它。' },
  { name: '铁甲鼠', hp: 37, speed: 0.074, hit: 20, score: 200, size: 64, tip: '护甲抵挡一半箭伤，试试炮击。' },
  {
    name: '火药鼠',
    hp: 24,
    speed: 0.124,
    hit: 8,
    score: 185,
    size: 56,
    tip: '在海上停船开炮。红圈满前击沉它。'
  },
  { name: '宝箱鼠', hp: 18, speed: 0.118, hit: 0, score: 260, size: 57, tip: '击沉得 6 条鱼，城防恢复 8 点。' },
  {
    name: '独眼船长',
    hp: 335,
    speed: 0.073,
    hit: 14,
    score: 1500,
    size: 108,
    tip: '在海中连续炮击。用齐射猛攻旗舰。'
  }
]

const PERKS = [
  { id: 'net', name: '一网打尽', detail: '每次捞鱼多得 2 条', icon: 8, group: 0, max: 2 },
  { id: 'fleet', name: '顺风满帆', detail: '所有岗位开工速度提高 22%', icon: 6, group: 0, max: 2 },
  { id: 'gift', name: '战利品', detail: '每击沉 3 艘船，获得 3 条鱼', icon: 14, group: 0, max: 1 },
  { id: 'bait', name: '猫薄荷', detail: '招募和齐射少花 1 条鱼', icon: 0, group: 0, max: 2 },
  { id: 'bow', name: '鹰眼弓', detail: '所有弓箭伤害提高 40%', icon: 4, group: 1, max: 3 },
  { id: 'rain', name: '疾风箭', detail: '弓手自动射速提高 35%', icon: 11, group: 1, max: 3 },
  { id: 'pierce', name: '破甲箭', detail: '弓箭无视护甲，对船长伤害翻倍', icon: 15, group: 1, max: 1 },
  { id: 'fire', name: '烈焰弹', detail: '炮击伤害提高 60%', icon: 10, group: 2, max: 3 },
  { id: 'ice', name: '寒霜弹', detail: '炮击使敌船减速 55%，持续 3 秒', icon: 7, group: 2, max: 1 },
  { id: 'blast', name: '开花弹', detail: '炮击范围扩大 50%，击退更远', icon: 5, group: 2, max: 2 },
  { id: 'koi', name: '锦鲤跃龙门', detail: '锦鲤冲浪伤害翻倍，击退更远', icon: 'koi', group: 3, max: 1 },
  { id: 'heal', name: '回春潮', detail: '每次召唤锦鲤，城防恢复 6 点', icon: 1, group: 3, max: 1 },
  { id: 'echo', name: '好事成双', detail: '每次冲浪后，保留最后一枚爪印', icon: 2, group: 3, max: 1 },
  { id: 'wall', name: '金刚木', detail: '城防上限增加 30，立即恢复 45 点', icon: 9, group: 3, max: 2 },
  { id: 'lucky', name: '星光祝福', detail: '所有攻击有 25% 概率造成双倍伤害', icon: 3, group: 3, max: 2 }
]
const PERK = {}
PERKS.forEach((p) => {
  PERK[p.id] = p
})

const MAX_ARCHERS = 6
const WAVES = 5
const JOBS = ['捞鱼', '招弓手', '开炮']
const COLORS = ['#1098b5', '#35875c', '#d95833', '#7955ae']
const FLEET_NAMES = ['鼠海盗来袭', '快艇突袭', '铁甲舰队', '炮火封锁', '船长决战']
const ARCHER_SPOTS = [0.395, 0.605, 0.245, 0.755, 0.096, 0.904]
const OUTFITS = [
  { name: '金冠喵王', prefix: '', stars: 0 },
  { name: '蓝海提督', prefix: 'admiral_', stars: 3 },
  { name: '追星法师', prefix: 'wizard_', stars: 9 }
]
const VERSION = 1

module.exports = {
  PORTS,
  FOES,
  PERKS,
  PERK,
  MAX_ARCHERS,
  WAVES,
  JOBS,
  COLORS,
  FLEET_NAMES,
  ARCHER_SPOTS,
  OUTFITS,
  VERSION
}
