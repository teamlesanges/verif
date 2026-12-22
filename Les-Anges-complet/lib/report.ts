export const categories = {
  spread: 'Balle droite', bush: 'No Bush', range: 'No Range', recoil: 'No Recoil',
  vision: 'Aide visuelle', aim: 'Aide à la visée', damage: 'Dégâts modifiés', plugin: 'Mods et plugins',
} as const
export const reasons = {
  name: 'Nom de fichier ou de dossier associé à un mod',
  config: 'Option activée dans une configuration',
  spread: 'Dispersion nulle dans les paramètres de tir',
  range: 'Portée nulle ou supérieure à 2 000 unités',
  recoil: 'Recul nul dans les paramètres de tir',
  damage: 'Multiplicateur de dégâts supérieur à 1',
  plugin: 'Extension ou chargeur de mods',
  mods: 'Ressource ajoutée dans un dossier de mods',
  weapon: 'Réglages d’armes hors archive',
  foliage: 'Ressource de végétation vide',
} as const
export const statuses = {pending:'À examiner', approved:'Validé', followup:'À revoir', rejected:'Refusé'} as const
export type Game = 'GTA V' | 'FiveM'
export const games: Game[] = ['GTA V','FiveM']
export type Category = keyof typeof categories
export type Status = keyof typeof statuses
export type Finding = { game: Game, name: string, category: Category, reason: keyof typeof reasons }
export type Stat = { game: Game, files: number, read: number, skipped: number, archives: number, omitted?: number }
export type Scan = { stats: Stat[], findings: Finding[], count: number }
export type Player = { player: string, discord: string }
export type Item = Player & { id: string, created: number, count: number, status: Status }
export type Report = Item & {report: Scan, note: string, reviewed: number | null}
export const pageSize = 12
export const maxFindings = 80
export const printable = (name:string) => name.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069/\\:]/g,'').slice(0,100).trim() || 'Fichier'
