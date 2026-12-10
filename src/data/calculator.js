/**
 * Food Freshness and Shelf Life Calculation Engine
 */

const DAY_MS = 86_400_000;

export function localDateString(date = new Date(), offsetDays = 0) {
  const local = new Date(date);
  local.setDate(local.getDate() + offsetDays);
  return [local.getFullYear(), local.getMonth() + 1, local.getDate()]
    .map((part, i) => String(part).padStart(i ? 2 : 4, '0')).join('-');
}

function calendarTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  // Date.parse can normalize an impossible date, e.g. Feb 30 into March.
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return NaN;
  return timestamp;
}

export function calculateFreshness({
  item,
  storage = 'fridge',
  isOpened = false,
  now = new Date(),
  selectedDate = localDateString(now),
}) {
  const inputDay = calendarTimestamp(selectedDate);
  const currentDay = calendarTimestamp(localDateString(now));
  const daysElapsed = (currentDay - inputDay) / DAY_MS;

  // Determine standard total shelf life based on chosen storage & opened state
  let totalAllowedDays = 7; // default fallback
  let storageLabel = 'Refrigerator';

  if (storage === 'pantry') {
    storageLabel = 'Pantry';
    totalAllowedDays = isOpened 
      ? item.pantryLife.openedDays 
      : item.pantryLife.unopenedDays;
  } else if (storage === 'freezer') {
    storageLabel = 'Freezer';
    totalAllowedDays = item.freezeLife.days ?? 90;
  } else {
    // fridge
    storageLabel = 'Refrigerator';
    totalAllowedDays = isOpened 
      ? item.refrigLife.openedDays 
      : item.refrigLife.unopenedDays;
  }

  // Handle case where food should never be stored at this location (e.g. raw meat in pantry)
  if (totalAllowedDays === 0) {
    return {
      status: 'danger',
      statusText: 'Unsafe Storage Method',
      percentage: 0,
      daysElapsed: 0,
      daysRemaining: 0,
      totalAllowedDays: 0,
      advice: `⚠️ ${item.name} should NOT be kept in the ${storageLabel.toLowerCase()}. Store in the ${item.idealStorage} immediately.`,
      color: '#F43F5E',
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
      isUnsafeStorage: true
    };
  }

  if (!Number.isFinite(daysElapsed) || daysElapsed < 0) {
    return {
      status: 'invalid',
      statusText: 'Check the selected date',
      percentage: 0,
      daysElapsed: null,
      daysRemaining: null,
      totalAllowedDays,
      expiryDate: null,
      advice: 'Enter a valid purchase or opening date no later than today.',
      color: '#94A3B8',
      badgeClass: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
      isUnsafeStorage: false,
      storageLabel,
      isOpened,
    };
  }
  const daysRemaining = totalAllowedDays - daysElapsed;

  // Calculate freshness percentage (100% = fresh, 0% = expired)
  let percentage = Math.round((daysRemaining / totalAllowedDays) * 100);
  percentage = Math.max(0, Math.min(100, percentage));

  // Determine status and actionable advice
  let status = 'fresh';
  let statusText = 'Within estimated storage window';
  let color = '#10B981';
  let badgeClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
  let advice = 'This estimate does not verify that the food is safe. Follow package directions and official storage guidance.';

  if (daysRemaining < 0) {
    const expiredDaysAgo = Math.abs(daysRemaining);
    status = 'expired';
    statusText = `Past estimated window (${expiredDaysAgo}d)`;
    color = '#F43F5E';
    badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-500/30';
    
    advice = 'This item is past the app’s estimate. Check official storage guidance; never taste food to test its safety.';
  } else if (daysRemaining <= Math.max(2, Math.ceil(totalAllowedDays * 0.2))) {
    status = 'caution';
    statusText = `Consume Soon (${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} left)`;
    color = '#F59E0B';
    badgeClass = 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    advice = `Estimated time remaining: ${daysRemaining} days. This is not a safety determination.`;
  } else if (daysRemaining <= Math.ceil(totalAllowedDays * 0.5)) {
    status = 'good';
    statusText = `Within estimate (${daysRemaining} days left)`;
    color = '#38BDF8';
    badgeClass = 'bg-sky-500/20 text-sky-300 border-sky-500/30';
    advice = 'Follow package instructions and use the estimate for planning only.';
  }

  // Formatting date calculations
  const expiryDate = new Date(inputDay + totalAllowedDays * DAY_MS);
  const formattedExpiryDate = expiryDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });

  return {
    status,
    statusText,
    percentage,
    daysElapsed,
    daysRemaining,
    totalAllowedDays,
    expiryDate: formattedExpiryDate,
    advice,
    color,
    badgeClass,
    isUnsafeStorage: false,
    storageLabel,
    isOpened
  };
}
