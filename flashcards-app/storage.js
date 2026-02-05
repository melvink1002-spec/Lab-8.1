const STORAGE_KEY = 'flashcards.v1'
const SCHEMA_VERSION = 1

export function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY)
    if(!raw) return {version:SCHEMA_VERSION,decks:[]}
    const parsed = JSON.parse(raw)
    if(!parsed || typeof parsed !== 'object') return {version:SCHEMA_VERSION,decks:[]}
    if(parsed.version !== SCHEMA_VERSION){
      // simple migration: return empty but preserve raw under backup
      localStorage.setItem(STORAGE_KEY + '.backup', raw)
      return {version:SCHEMA_VERSION,decks:[]}
    }
    return parsed
  }catch(e){
    console.warn('Failed to load state',e)
    return {version:SCHEMA_VERSION,decks:[]}
  }
}

export function saveState(state){
  try{
    const out = JSON.stringify({...state,version:SCHEMA_VERSION})
    localStorage.setItem(STORAGE_KEY,out)
  }catch(e){
    console.warn('Failed to save state',e)
  }
}
