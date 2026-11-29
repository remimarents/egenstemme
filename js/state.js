// Felles tilstand for appen
import { get, put, addSnapshot } from './store.js';
import { DEFAULT_TOUCH } from './touch-guard.js';
import { dutyPage, DUTY_ID } from './vocab.js';

export const APP_VERSION = '0.9.0';

export const state = {
  profile: null,
  board: null,
  pageStack: ['home'],
  strip: [],
  mode: 'tm', // 'tm' | 'edit'
};

export function defaultProfile() {
  return {
    id: 'lokal', displayName: '', createdAt: new Date().toISOString(), level: 2,
    voice: null, voicePack: 'remi', rate: 1,
    tapMode: 'begge', // 'begge' (snakk + stripe) | 'snakk' | 'stripe'
    touch: { ...DEFAULT_TOUCH },
    colorMode: 'kant', // 'kant' | 'fyll' | 'av'
    showLabels: true,
    theme: 'lys', // 'lys' | 'mork' (bare talebrettet)
    spacing: 'normal', // 'tett' | 'normal' | 'luftig'
    pronunciations: [],
    lockHash: null, lockSalt: null,
    features: { autoHome: true, signSymbols: true, alarmSound: true },
    symbolPrefs: { primary: 'dagsplan' },
    mulberryNames: {}, // egne norske navn på Mulberry-symboler { fil: [ord] }
    signList: [],
    lastBackupAt: null,
    setupDone: false,
  };
}

export async function loadState() {
  state.profile = await get('kv', 'profile');
  state.board = await get('kv', 'board');
  if (state.profile) {
    state.profile = { ...defaultProfile(), ...state.profile, touch: { ...DEFAULT_TOUCH, ...state.profile.touch }, features: { ...defaultProfile().features, ...state.profile.features } };
  }
}

export const saveProfile = () => put('kv', 'profile', state.profile);
export const saveBoard = () => put('kv', 'board', state.board);
export const snapshot = (reason) => addSnapshot(reason, { board: state.board, profile: { ...state.profile, lockHash: undefined, lockSalt: undefined } });

export const currentPage = () => {
  const id = state.pageStack[state.pageStack.length - 1];
  if (id === DUTY_ID) return dutyPage(state.board);
  return state.board.pages[id] || state.board.pages.home;
};

const listeners = new Set();
export const onRender = (fn) => listeners.add(fn);
export const render = () => listeners.forEach((fn) => fn());
