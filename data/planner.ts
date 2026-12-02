import { z } from 'zod';
import { ChecklistAction, DailyPlan, Priority, deskItemLimit } from '../shared/types';

const checklistActions = [
  z.object({ type: z.literal('add'), title: z.string().trim().min(1).max(120) }).strict(),
  z.object({ type: z.literal('toggle'), id: z.string().uuid() }).strict(),
  z.object({ type: z.literal('remove'), id: z.string().uuid() }).strict(),
] as const;
const checklistSchema = z.discriminatedUnion('type', checklistActions);
export const planActionSchema = z.discriminatedUnion('type', [
  ...checklistActions,
  z.object({ type: z.literal('goal'), minutes: z.number().int().min(15).max(360) }).strict(),
]);

function updateTasks(tasks: Priority[], action: ChecklistAction, newId: string, limit: number) {
  switch (action.type) {
    case 'add':
      if (tasks.length >= limit) throw new Error(`This checklist can hold up to ${limit} items.`);
      return [...tasks, { id: newId, title: action.title, done: false }];
    case 'toggle':
      return tasks.map((task) => (task.id === action.id ? { ...task, done: !task.done } : task));
    case 'remove':
      return tasks.filter((task) => task.id !== action.id);
  }
}
export function updateDailyPlan(plan: DailyPlan, input: unknown, newId: string) {
  const action = planActionSchema.parse(input);
  return action.type === 'goal'
    ? { ...plan, focusGoal: action.minutes }
    : { ...plan, tasks: updateTasks(plan.tasks, action, newId, 5) };
}
export function updateDeskChecklist(tasks: Priority[], input: unknown, newId: string) {
  return updateTasks(tasks, checklistSchema.parse(input), newId, deskItemLimit);
}
