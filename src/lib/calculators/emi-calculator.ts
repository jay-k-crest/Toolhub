export interface EMICalculationResult {
  emi: number;
  totalInterest: number;
  totalPayment: number;
  amortizationSchedule: Array<{
    month: number;
    principalPaid: number;
    interestPaid: number;
    remainingPrincipal: number;
  }>;
}

export function annuityFactor(monthlyRate: number, months: number): number {
  if (!Number.isFinite(months) || !Number.isFinite(monthlyRate) || months <= 0 || monthlyRate < 0) return 0;
  return monthlyRate === 0 ? months : -Math.expm1(-months * Math.log1p(monthlyRate)) / monthlyRate;
}

export function calculateEMI(principal: number, annualRate: number, tenureYears: number): EMICalculationResult {
  const P = principal;
  const r = annualRate / 12 / 100;
  const n = Math.round(tenureYears * 12);
  const factor = annuityFactor(r, n);

  if (!Number.isFinite(P) || P <= 0 || !factor || n > 1200) {
    return {
      emi: 0,
      totalInterest: 0,
      totalPayment: 0,
      amortizationSchedule: [],
    };
  }

  // Monthly EMI Formula
  const emi = P / factor;
  const totalPayment = emi * n;
  const totalInterest = totalPayment - P;

  const amortizationSchedule = [];
  let remainingPrincipal = P;

  for (let i = 1; i <= n; i++) {
    const interestPaid = remainingPrincipal * r;
    const principalPaid = emi - interestPaid;
    remainingPrincipal = i === n ? 0 : Math.max(0, remainingPrincipal - principalPaid);

    amortizationSchedule.push({
      month: i,
      principalPaid,
      interestPaid,
      remainingPrincipal,
    });
  }

  return {
    emi,
    totalInterest,
    totalPayment,
    amortizationSchedule,
  };
}
