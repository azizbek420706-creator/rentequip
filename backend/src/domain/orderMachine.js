// Buyurtma holat mashinasi: qaysi holatdan qaysi amal bilan qayerga, kim bajara oladi.
export const STATUS_UZ = {
  pending: 'Tasdiq kutilmoqda', awaiting_payment: "To'lov kutilmoqda", payment_review: "To'lov tasdig'i kutilmoqda", paid: "To'landi", delivering: 'Yetkazilmoqda',
  active: 'Topshirildi (ijarada)', returning: 'Qaytarilmoqda', completed: 'Yakunlandi',
  rejected: 'Rad etildi', cancelled: 'Bekor qilindi', disputed: 'Nizoda'
};
// actor: 'renter' | 'owner' | 'admin' | 'system'
export const TRANSITIONS = {
  pending:          { accept: ['awaiting_payment', ['owner', 'admin']], reject: ['rejected', ['owner', 'admin']], cancel: ['cancelled', ['renter']], expire: ['cancelled', ['system']] },
  awaiting_payment: { pay: ['payment_review', ['renter']], dispute_pay: ['awaiting_payment', ['renter']], resolve_pay: ['awaiting_payment', ['admin']], cancel: ['cancelled', ['renter', 'owner', 'admin']] },
  payment_review:   { confirm_payment: ['paid', ['owner', 'admin']], reject_payment: ['awaiting_payment', ['owner', 'admin']], escalate_pay: ['payment_review', ['renter']], resolve_pay: ['paid', ['admin']], cancel: ['cancelled', ['renter', 'owner', 'admin']] },
  paid:             { ship: ['delivering', ['owner', 'admin']], cancel: ['cancelled', ['renter', 'admin']] },
  delivering:       { handover: ['active', ['renter', 'owner']] },
  active:           { extend: ['active', ['renter']], pay: ['active', ['renter']], confirm_payment: ['active', ['owner', 'admin']], reject_payment: ['active', ['owner', 'admin']], escalate_pay: ['active', ['renter']], dispute_pay: ['active', ['renter']], resolve_pay: ['active', ['admin']], start_return: ['returning', ['renter', 'owner']] },
  returning:        { return_act: ['returning', ['renter', 'owner']], release_deposit: ['completed', ['owner', 'admin']], claim: ['returning', ['owner']], accept_claim: ['completed', ['renter']], dispute: ['disputed', ['renter', 'owner']] },
  disputed:         { resolve: ['completed', ['admin']] }
};
export function canTransition(status, action, actor) {
  const t = TRANSITIONS[status]?.[action];
  if (!t) return { ok: false, error: `«${STATUS_UZ[status] || status}» holatida «${action}» amalini bajarib bo'lmaydi` };
  if (!t[1].includes(actor) && !(actor === 'admin' && t[1].includes('owner'))) return { ok: false, forbidden: true, error: "Bu amal uchun ruxsat yo'q" };
  return { ok: true, to: t[0] };
}
export const ACTIVE_STATUSES = ['pending', 'awaiting_payment', 'payment_review', 'paid', 'delivering', 'active', 'returning', 'disputed'];
