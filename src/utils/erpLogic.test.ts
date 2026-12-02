import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildManagementAlerts,
  buildOrderWorkflow,
  calculateShortage,
  calculateWasteRate,
  canRoleAccessModule,
  computeDashboardMetrics,
  consumePaperRoll,
  generateNextOrderNumber,
  isOrderDelayed,
} from './erpLogic';
import { calculateMinutesBetween } from './jalali';
import { createInitialSeedData } from '../data/seedData';
import type { PaperRoll } from '../types/erp';

test('generateNextOrderNumber increments highest sequence cleanly', () => {
  const seed = createInitialSeedData();
  const next = generateNextOrderNumber(seed.orders, 1405);
  assert.equal(next, 'KM-1405-079');
});

test('buildOrderWorkflow disables optional poster, diecut, and gluing stages when not required', () => {
  const stages = buildOrderWorkflow({
    needsPoster: false,
    needsDiecut: false,
    needsGluing: true,
    needsPrint: true,
  });
  assert.equal(stages.find((s) => s.stage === 'poster_received')?.enabled, false);
  assert.equal(stages.find((s) => s.stage === 'poster_mounted')?.enabled, false);
  assert.equal(stages.find((s) => s.stage === 'diecut')?.enabled, false);
  assert.equal(stages.find((s) => s.stage === 'gluing')?.enabled, true);
  assert.equal(stages.find((s) => s.stage === 'flexo')?.enabled, true);
  assert.equal(stages.find((s) => s.stage === 'order_registered')?.status, 'completed');
});

test('calculateShortage strictly separates production shortage from waste', () => {
  // Ordered 5000, produced 4850 good (even if 400 were wasted during overrun) -> shortage is 150, NOT 400
  assert.equal(calculateShortage(5000, 4850), 150);
  // Ordered 5000, produced 5050 good -> shortage is 0
  assert.equal(calculateShortage(5000, 5050), 0);
  assert.equal(calculateWasteRate(250, 5000), 5);
  assert.equal(calculateWasteRate(0, 0), 0);
});

test('consumePaperRoll keeps partial roll in inventory and blocks over-consumption', () => {
  const roll: PaperRoll = {
    id: 'roll-test',
    rollCode: 'RL-1405-101',
    sourceType: 'purchased',
    paperType: 'kraftliner',
    grammage: 175,
    widthCm: 140,
    initialWeightKg: 1200,
    consumedWeightKg: 0,
    remainingWeightKg: 1200,
    batchNumber: 'B-101',
    supplierOrMachine: 'کاغذسازی پارس',
    entryDate: '2026-11-20',
    warehouseLocation: 'سالن ۱ - ردیف A',
  };

  const res = consumePaperRoll(roll, 450, '2026-12-01T10:00:00Z');
  assert.ok(res.updatedRoll);
  assert.equal(res.updatedRoll.sourceType, 'partial');
  assert.equal(res.updatedRoll.consumedWeightKg, 450);
  assert.equal(res.updatedRoll.remainingWeightKg, 750);
  assert.equal(res.updatedRoll.parentRollCode, 'RL-1405-101');

  const over = consumePaperRoll(res.updatedRoll, 900, '2026-12-01T11:00:00Z');
  assert.equal(over.updatedRoll, null);
  assert.ok(over.error);
});

test('computeDashboardMetrics & buildManagementAlerts reflect live factory state', () => {
  const seed = createInitialSeedData();
  const refDate = '2026-12-02T12:00:00Z';
  const metrics = computeDashboardMetrics(seed, refDate);
  assert.equal(metrics.totalOrders, seed.orders.length);
  assert.ok(metrics.delayedOrders >= 1);
  assert.ok(metrics.partialRollsCount >= 2);
  assert.ok(metrics.totalPaperStockKg > 0);
  assert.ok(metrics.unassignedSheetsCount >= 1);

  const alerts = buildManagementAlerts(seed, refDate);
  assert.ok(alerts.some((a) => a.category === 'سفارش عقب‌افتاده'));
  assert.ok(alerts.some((a) => a.category === 'کمبود موجودی کاغذ'));
  assert.ok(alerts.some((a) => a.category === 'ورق بدون تعیین مرحله بعد'));
  assert.ok(alerts.some((a) => a.category === 'توقف خط و خرابی دستگاه'));
});

test('isOrderDelayed ignores completed/delivered orders and catches overdue active orders', () => {
  const seed = createInitialSeedData();
  const delivered = seed.orders.find((o) => o.status === 'delivered')!;
  const overdue = seed.orders.find((o) => o.orderNumber === 'KM-1405-073')!;
  assert.equal(isOrderDelayed(delivered, '2026-12-10T00:00:00Z'), false);
  assert.equal(isOrderDelayed(overdue, '2026-12-02T00:00:00Z'), true);
});

test('RBAC role access restricts factory manager, warehouse keeper, and production operator appropriately', () => {
  assert.equal(canRoleAccessModule('system_admin', 'users'), true);
  assert.equal(canRoleAccessModule('system_admin', 'settings'), true);
  assert.equal(canRoleAccessModule('factory_manager', 'reports'), true);
  assert.equal(canRoleAccessModule('factory_manager', 'users'), false);
  assert.equal(canRoleAccessModule('factory_manager', 'settings'), false);
  assert.equal(canRoleAccessModule('warehouse_keeper', 'paper-warehouse'), true);
  assert.equal(canRoleAccessModule('warehouse_keeper', 'corrugator'), false);
  assert.equal(canRoleAccessModule('warehouse_keeper', 'users'), false);
  assert.equal(canRoleAccessModule('production_operator', 'corrugator'), true);
  assert.equal(canRoleAccessModule('production_operator', 'paper-warehouse'), false);
  assert.equal(canRoleAccessModule('production_operator', 'settings'), false);
});

test('calculateMinutesBetween handles same-day and overnight shifts', () => {
  assert.equal(calculateMinutesBetween('07:00', '15:00'), 480);
  assert.equal(calculateMinutesBetween('22:00', '06:00'), 480);
});
