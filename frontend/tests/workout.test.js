import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, mock, test } from 'node:test';
import { api } from '../src/lib/api.ts';
import { normalizePlan } from '../src/lib/plan.ts';
import { withTargets } from '../src/lib/planEditor.ts';
import { collectCompletedSets, getDefaultSet, getSetKey } from '../src/lib/workout.ts';

const seedPlan = JSON.parse(
  readFileSync(new URL('../../data/workout_plan.json', import.meta.url), 'utf8'),
);
const exercise = {
  id: 'press',
  name: 'Press',
  nameEn: 'Press',
  primaryMuscles: [],
  equipment: 'machine',
  technique: '',
  imageUrl: '',
  sets: 3,
  reps: { min: 8, max: 12, perSide: true },
  restSeconds: { min: 90, max: 120 },
  weightKg: 25,
};

afterEach(() => mock.restoreAll());

test('legacy plans recover stable day IDs and UI names without changing the saved seed', () => {
  const original = structuredClone(seedPlan);
  const normalized = normalizePlan(seedPlan);

  assert.equal(normalized.version, 1);
  assert.deepEqual(
    normalized.days.map((day) => day.id),
    ['PUSH', 'PULL', 'LEGS'],
  );
  assert.deepEqual(
    normalized.days.map((day) => day.name),
    ['Грудь и плечи', 'Спина', 'Ноги'],
  );
  assert.equal(normalized.days.flatMap((day) => day.exercises).length, 19);
  assert.deepEqual(seedPlan, original);
});

test('versioned plans retain custom names, targets, and exercise order', () => {
  const plan = normalizePlan(seedPlan);
  plan.version = 2;
  plan.name = 'Custom program';
  plan.days[0].name = 'Custom day';
  plan.days[0].exercises.reverse();
  plan.days[0].exercises[0].sets = 5;

  assert.deepEqual(normalizePlan(plan), plan);
});

test('set defaults use the first matching history entry and preserve zero or missing weights', () => {
  const history = [
    { sets: [{ exerciseId: exercise.id, number: 1, weight: 0 }] },
    { sets: [{ exerciseId: exercise.id, number: 1, weight: 70 }] },
  ];
  assert.deepEqual(getDefaultSet(exercise, 1, history), { weight: '0', reps: '8', done: false });
  assert.equal(getDefaultSet(exercise, 2, history).weight, '25');

  history[0].sets[0].weight = null;
  assert.equal(getDefaultSet(exercise, 1, history).weight, '25');
  assert.equal(getDefaultSet({ ...exercise, weightKg: null }, 1, history).weight, '');
});

test('migrated exercises reuse legacy weights and prefer the most recent matching set', () => {
  const migratedExercise = { ...exercise, id: 'imported-press', previousExerciseIds: ['press'] };
  const history = [
    { sets: [{ exerciseId: 'unrelated', number: 1, weight: 99 }] },
    { sets: [{ exerciseId: 'press', number: 1, weight: 40 }] },
  ];
  const originalHistory = structuredClone(history);

  assert.equal(getDefaultSet(migratedExercise, 1, history).weight, '40');
  assert.equal(getDefaultSet(migratedExercise, 2, history).weight, '25');
  assert.deepEqual(history, originalHistory);

  history.unshift({ sets: [{ exerciseId: 'imported-press', number: 1, weight: 45 }] });
  assert.equal(getDefaultSet(migratedExercise, 1, history).weight, '45');

  history.unshift({ sets: [{ exerciseId: 'press', number: 1, weight: 0 }] });
  assert.equal(getDefaultSet(migratedExercise, 1, history).weight, '0');
  history[0].sets[0].weight = null;
  assert.equal(getDefaultSet(migratedExercise, 1, history).weight, '25');
});

test('invalid cached exercise aliases do not break workout defaults', () => {
  const history = [{ sets: [{ exerciseId: exercise.id, number: 1, weight: 30 }] }];
  for (const previousExerciseIds of [null, 'press', [null, 12, {}]]) {
    assert.equal(getDefaultSet({ ...exercise, previousExerciseIds }, 1, history).weight, '30');
  }
});

test('completion includes only completed planned sets in day order and keeps unweighted sets null', () => {
  const secondExercise = { ...exercise, id: 'row', sets: 1 };
  const day = { exercises: [exercise, secondExercise] };
  const draftSets = {
    'row:1': { weight: '12.5', reps: '9', done: true },
    'press:3': { weight: '', reps: '8', done: true },
    'press:1': { weight: '30', reps: '10', done: true },
    'press:4': { weight: '30', reps: '10', done: true },
  };
  const original = structuredClone(draftSets);
  const getSet = (currentExercise, setNumber) =>
    draftSets[getSetKey(currentExercise.id, setNumber)] ?? {
      weight: '',
      reps: '8',
      done: false,
    };

  assert.deepEqual(collectCompletedSets(day, getSet), [
    { exerciseId: 'press', number: 1, weight: 30, reps: 10 },
    { exerciseId: 'press', number: 3, weight: null, reps: 8 },
    { exerciseId: 'row', number: 1, weight: 12.5, reps: 9 },
  ]);
  assert.deepEqual(draftSets, original);
});

test('replacing an exercise keeps set and range targets while resetting its weight', () => {
  const replacement = { ...exercise, id: 'replacement', name: 'Replacement' };
  const updated = withTargets(replacement, exercise);

  assert.equal(updated.id, replacement.id);
  assert.equal(updated.sets, exercise.sets);
  assert.deepEqual(updated.reps, exercise.reps);
  assert.deepEqual(updated.restSeconds, exercise.restSeconds);
  assert.equal(updated.weightKg, null);
  assert.equal(exercise.weightKg, 25);
});

test('API requests preserve the URL, options, and successful response', async () => {
  const payload = { version: 2 };
  const options = { method: 'PUT', body: JSON.stringify(payload) };
  const fetchMock = mock.method(globalThis, 'fetch', async () => Response.json(payload));

  assert.deepEqual(await api('/api/v1/plan', options), payload);
  assert.deepEqual(fetchMock.mock.calls[0].arguments, ['/api/v1/plan', options]);
});

test('API failures preserve server messages and localized validation and retry fallbacks', async (context) => {
  const cases = [
    {
      name: 'conflict message',
      response: () => Response.json({ detail: 'План уже изменён.' }, { status: 409 }),
      message: 'План уже изменён.',
    },
    {
      name: 'validation fallback',
      response: () => Response.json({ detail: [] }, { status: 422 }),
      message: 'Проверьте значения: названия, диапазоны и количество подходов.',
    },
    {
      name: 'server failure fallback',
      response: () => new Response('Unavailable', { status: 503 }),
      message: 'Сервер не сохранил изменения. Повторите попытку.',
    },
  ];
  for (const { name, response, message } of cases) {
    await context.test(name, async () => {
      const fetchMock = mock.method(globalThis, 'fetch', async () => response());
      await assert.rejects(api('/api/v1/plan'), { message });
      fetchMock.mock.restore();
    });
  }
});

test('a network failure reports that changes have not been saved', async () => {
  mock.method(globalThis, 'fetch', async () => {
    throw Error('Connection refused');
  });
  await assert.rejects(api('/api/v1/plan'), {
    message: 'Нет связи с сервером. Изменения не сохранены. Повторите попытку.',
  });
});
