import { itemById, type Item } from './config/economy.ts'

const KEY = 'looseapex:goal'
/** The one thing in the shop this player is driving for, or null. What is owned already is no goal. */
export function savingFor(wallet: { owns(id: string): boolean }): Item | null {
  try {
    const item = itemById(localStorage.getItem(KEY) ?? '')
    return item && !wallet.owns(item.id) ? item : null
  } catch {
    return null
  }
}
export function setGoal(id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, id)
    else localStorage.removeItem(KEY)
  } catch {
    // Private mode: no goal, then.
  }
}
