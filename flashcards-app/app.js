import { loadState, saveState } from './storage.js'

/* Simple utilities */
const qs = (s, el=document) => el.querySelector(s)
const qsa = (s, el=document) => Array.from(el.querySelectorAll(s))
const el = id => document.getElementById(id)

/* App state */
let state = loadState()
let selectedDeckId = null

/* Elements */
const decksList = el('decks-list')
const decksEmpty = el('decks-empty')
const createDeckBtn = el('create-deck-btn')
const createCardBtn = el('create-card-btn')
const cardsGrid = el('cards-grid')
const cardsEmpty = el('cards-empty')
const deckSearch = el('deck-search')
const searchCount = el('search-count')

/* Modal component with focus trap */
const modal = el('modal')
const modalPanel = qs('.modal-panel')
const modalTitle = el('modal-title')
const modalForm = el('modal-form')
let lastFocused = null
let modalDismissHandlers = []

function openModal({title='Modal',data={},onSubmit}){
  lastFocused = document.activeElement
  modalTitle.textContent = title
  modalForm.name.value = data.name || ''
  modalForm.front.value = data.front || ''
  modalForm.back.value = data.back || ''
  modal.removeAttribute('hidden')
  modal.setAttribute('aria-hidden','false')
  document.body.style.overflow = 'hidden'

  // focus first input
  const focusable = qsa('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])', modalPanel)
  if(focusable.length) focusable[0].focus()

  function onKey(e){
    if(e.key === 'Escape') closeModal()
    if(e.key === 'Tab') trapTab(e, focusable)
  }

  function onBackdrop(e){
    if(e.target.dataset.dismiss === 'modal') closeModal()
  }

  modal.addEventListener('click', onBackdrop)
  window.addEventListener('keydown', onKey)
  modalDismissHandlers = [() => modal.removeEventListener('click', onBackdrop), () => window.removeEventListener('keydown', onKey)]

  modalForm.onsubmit = (ev) => {
    ev.preventDefault()
    const dataOut = {
      name: modalForm.name.value.trim(),
      front: modalForm.front.value.trim(),
      back: modalForm.back.value.trim()
    }
    if(onSubmit) onSubmit(dataOut)
    closeModal()
  }
}

function trapTab(e, focusable){
  const first = focusable[0], last = focusable[focusable.length-1]
  if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus() }
  else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus() }
}

function closeModal(){
  modal.setAttribute('aria-hidden','true')
  modal.setAttribute('hidden','')
  document.body.style.overflow = ''
  modalDismissHandlers.forEach(fn => fn())
  modalDismissHandlers = []
  if(lastFocused && lastFocused.focus) lastFocused.focus()
}

// wire dismiss buttons
qsa('[data-dismiss="modal"]').forEach(btn => btn.addEventListener('click', closeModal))
qs('.modal-close').addEventListener('click', closeModal)

/* Rendering */
function render(){
  renderDecks()
  renderCards()
  saveState(state)
}

function renderDecks(filterText=''){
  decksList.innerHTML = ''
  const decks = state.decks || []
  const filtered = decks.filter(d => d.name.toLowerCase().includes(filterText.toLowerCase()) || (d.cards||[]).some(c => c.front.toLowerCase().includes(filterText.toLowerCase()) || c.back.toLowerCase().includes(filterText.toLowerCase())))

  if(filtered.length === 0){
    decksEmpty.hidden = false
  } else { decksEmpty.hidden = true }

  for(const d of filtered){
    const li = document.createElement('li')
    const btn = document.createElement('button')
    btn.textContent = d.name + ` (${(d.cards||[]).length})`
    btn.setAttribute('role','link')
    btn.addEventListener('click', ()=> selectDeck(d.id))
    if(d.id === selectedDeckId) btn.setAttribute('aria-current','true')
    // controls
    const controls = document.createElement('div')
    controls.className='deck-controls'
    const edit = document.createElement('button'); edit.className='btn'; edit.textContent='Edit'; edit.addEventListener('click',(e)=>{e.stopPropagation(); openEditDeck(d)})
    const del = document.createElement('button'); del.className='btn'; del.textContent='Delete'; del.addEventListener('click',(e)=>{e.stopPropagation(); deleteDeck(d.id)})
    controls.append(edit,del)
    li.append(btn,controls)
    decksList.append(li)
  }
  searchCount.textContent = `${filtered.reduce((acc,d)=>acc+(d.cards?d.cards.length:0),0)} cards`;
}

function renderCards(){
  cardsGrid.innerHTML = ''
  const deck = state.decks.find(d=>d.id===selectedDeckId)
  if(!deck){ createCardBtn.disabled = true; cardsEmpty.hidden = false; return }
  createCardBtn.disabled = false
  const cards = deck.cards || []
  if(cards.length === 0){ cardsEmpty.hidden = false } else { cardsEmpty.hidden = true }

  for(const c of cards){
    const item = document.createElement('div'); item.className='card'; item.setAttribute('role','listitem')
    item.dataset.cardId = c.id
    const inner = document.createElement('div'); inner.className='card-inner'
    const front = document.createElement('div'); front.className='card-front'; front.innerHTML = `<strong>${escapeHtml(c.front || 'Front')}</strong><div class="meta">${c.id}</div>`
    const back = document.createElement('div'); back.className='card-back'; back.innerHTML = `<div>${escapeHtml(c.back || 'Back')}</div>`
    inner.append(front,back)
    // controls
    const controls = document.createElement('div'); controls.className='card-controls'
    const edit = document.createElement('button'); edit.className='btn'; edit.textContent='Edit'; edit.dataset.action='edit'
    const del = document.createElement('button'); del.className='btn'; del.textContent='Delete'; del.dataset.action='delete'
    controls.append(edit,del)
    item.append(inner,controls)
    cardsGrid.append(item)
  }
}

/* Helpers */
function generateId(prefix='id'){ return prefix + '-' + Math.random().toString(36).slice(2,9) }
function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') }

/* Selection and CRUD */
function selectDeck(id){ selectedDeckId = id; render() }

function openEditDeck(deck){
  openModal({title:'Edit Deck', data:{name:deck.name}, onSubmit:(data)=>{
    deck.name = data.name || deck.name
    render()
  }})
}

function deleteDeck(id){
  state.decks = state.decks.filter(d=>d.id!==id)
  if(selectedDeckId === id) selectedDeckId = state.decks.length ? state.decks[0].id : null
  render()
}

createDeckBtn.addEventListener('click', ()=>{
  openModal({title:'Create Deck', data:{}, onSubmit:(data)=>{
    const deck = { id: generateId('deck'), name: data.name || 'Untitled', cards: [] }
    state.decks.push(deck)
    selectedDeckId = deck.id
    render()
  }})
})

createCardBtn.addEventListener('click', ()=>{
  if(!selectedDeckId) return
  openModal({title:'Create Card', data:{}, onSubmit:(data)=>{
    const deck = state.decks.find(d=>d.id===selectedDeckId)
    deck.cards = deck.cards || []
    deck.cards.push({id:generateId('card'), front:data.front || '', back:data.back || ''})
    render()
  }})
})

/* Delegated card events: flip, edit, delete */
cardsGrid.addEventListener('click', (e)=>{
  const cardEl = e.target.closest('.card')
  if(!cardEl) return
  // if clicked control buttons
  const actionBtn = e.target.closest('button')
  if(actionBtn && actionBtn.dataset.action){
    const action = actionBtn.dataset.action
    const cardId = cardEl.dataset.cardId
    const deck = state.decks.find(d=>d.id===selectedDeckId)
    const card = deck.cards.find(c=>c.id===cardId)
    if(action === 'edit'){
      openModal({title:'Edit Card', data:{name:card.name||'', front:card.front, back:card.back}, onSubmit:(data)=>{
        card.front = data.front; card.back = data.back; render()
      }})
    } else if(action === 'delete'){
      deck.cards = deck.cards.filter(c=>c.id!==cardId); render()
    }
    return
  }
  // toggle flip
  cardEl.classList.toggle('is-flipped')
})

/* Debounced search */
let searchTimer = null
deckSearch.addEventListener('input', (e)=>{
  clearTimeout(searchTimer)
  const v = e.target.value
  searchTimer = setTimeout(()=>{ renderDecks(v) }, 300)
})

/* Study mode */
let studyIndex = 0
let studyListeners = []

export function enterStudyMode(deckId){
  const deck = state.decks.find(d=>d.id===deckId)
  if(!deck || !deck.cards || deck.cards.length === 0) return
  studyIndex = 0
  const overlay = document.createElement('div')
  overlay.className = 'study-overlay'
  overlay.innerHTML = `<div class="study-panel" role="dialog" aria-modal="true"><div class="study-card"></div><div class="study-controls"><button class="btn prev">Prev</button><button class="btn flip">Flip</button><button class="btn next">Next</button><button class="btn close">Exit</button></div></div>`
  document.body.append(overlay)

  function renderStudy(){
    const c = deck.cards[studyIndex]
    const container = overlay.querySelector('.study-card')
    container.innerHTML = `<div class="card large"><div class="card-inner"><div class="card-front"><strong>${escapeHtml(c.front)}</strong></div><div class="card-back">${escapeHtml(c.back)}</div></div></div>`
  }

  function onKey(e){
    if(e.key === 'ArrowRight' || e.key === ' ') { next(); e.preventDefault() }
    if(e.key === 'ArrowLeft') { prev(); e.preventDefault() }
    if(e.key === 'Escape') exit()
    if(e.key === 'f') { overlay.querySelector('.card').classList.toggle('is-flipped') }
  }

  function next(){ studyIndex = Math.min(deck.cards.length-1, studyIndex+1); renderStudy() }
  function prev(){ studyIndex = Math.max(0, studyIndex-1); renderStudy() }
  function exit(){
    document.body.removeChild(overlay)
    studyListeners.forEach(fn=>window.removeEventListener('keydown',fn))
    studyListeners = []
  }

  overlay.querySelector('.prev').addEventListener('click', prev)
  overlay.querySelector('.next').addEventListener('click', next)
  overlay.querySelector('.flip').addEventListener('click', ()=> overlay.querySelector('.card').classList.toggle('is-flipped'))
  overlay.querySelector('.close').addEventListener('click', exit)
  const keyHandler = onKey.bind(this)
  window.addEventListener('keydown', keyHandler)
  studyListeners.push(keyHandler)
  renderStudy()
}

/* Initialize minimal demo data if empty */
if(!state.decks || state.decks.length === 0){
  state.decks = [ { id: generateId('deck'), name: 'Sample Deck', cards: [ {id:generateId('card'), front:'What is HTML?', back:'A markup language for web pages.'}, {id:generateId('card'), front:'What is CSS?', back:'Styles for web pages.'} ] } ]
  selectedDeckId = state.decks[0].id
}

render()

/* Expose for debugging */
window._flash = { state, render, enterStudyMode }
