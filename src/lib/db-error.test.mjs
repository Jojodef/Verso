import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dbError } from './db-error.js';

test('un refus de la base garde le message de Supabase tel quel et dit quoi faire', () => {
  const e = dbError({ code: '42501', message: 'new row violates row-level security policy for table "edits"' }, 403);
  assert.match(e.aide, /RLS/);
  assert.equal(e.brut, 'code 42501 · HTTP 403 · new row violates row-level security policy for table "edits"');
  assert.match(dbError({ code: '23503', message: 'm', details: 'Key (user_id)', hint: 'h' }, 409).brut, /indice : h$/);
});

test('session refusée, limite du schéma, réseau coupé, code inconnu', () => {
  assert.match(dbError({ code: '42501', message: 'permission denied for table edits' }, 401).aide, /reconnecte-toi/);
  assert.equal(
    dbError({ code: 'P0001', message: 'Limite de 20 edits par jour atteinte' }, 400).aide,
    'Limite de 20 edits par jour atteinte'
  );
  assert.match(dbError({ message: 'TypeError: Load failed', details: 'a\nb', code: '' }, 0).aide, /n’a pas répondu/);
  assert.equal(dbError({ code: 'XX000', message: 'x' }, 500).aide, 'La base a refusé la demande.');
});
