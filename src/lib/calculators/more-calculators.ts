import { calculateIncomeTax } from "./finance-calculators";

export interface SIPResult {
  totalInvestment: number;
  estimatedReturns: number;
  totalValue: number;
  yearlySchedule: Array<{
    year: number;
    investmentAmount: number;
    interestEarned: number;
    endingBalance: number;
  }>;
}

export function calculateSIP(
  monthlyInvestment: number,
  expectedReturnRate: number,
  tenureYears: number,
  stepUpPercent: number = 0
): SIPResult {
  const years = Math.max(1, Math.min(40, tenureYears));
  const rate = expectedReturnRate / 100;
  
  let currentMonthlyInvestment = monthlyInvestment;
  let totalValue = 0;
  let totalInvestment = 0;
  
  const yearlySchedule = [];
  let cumInvestment = 0;
  let cumInterest = 0;
  let balance = 0;

  for (let year = 1; year <= years; year++) {
    let yearInvestment = 0;
    let yearStartBalance = balance;

    // Monthly compounding calculations
    for (let month = 1; month <= 12; month++) {
      // SIP investment happens at the beginning of each month
      balance += currentMonthlyInvestment;
      yearInvestment += currentMonthlyInvestment;
      totalInvestment += currentMonthlyInvestment;

      // Apply 1 month of interest
      const monthlyRate = rate / 12;
      const interest = balance * monthlyRate;
      balance += interest;
    }

    const yearInterest = balance - yearStartBalance - yearInvestment;
    cumInvestment = totalInvestment;
    cumInterest = balance - totalInvestment;

    yearlySchedule.push({
      year,
      investmentAmount: Math.round(cumInvestment),
      interestEarned: Math.round(cumInterest),
      endingBalance: Math.round(balance),
    });

    // Apply step up at the end of the year
    if (stepUpPercent > 0) {
      currentMonthlyInvestment = currentMonthlyInvestment * (1 + stepUpPercent / 100);
    }
  }

  return {
    totalInvestment: Math.round(totalInvestment),
    estimatedReturns: Math.round(balance - totalInvestment),
    totalValue: Math.round(balance),
    yearlySchedule,
  };
}

export interface LumpsumResult {
  totalInvestment: number;
  estimatedReturns: number;
  totalValue: number;
  yearlySchedule: Array<{
    year: number;
    investmentAmount: number;
    interestEarned: number;
    endingBalance: number;
  }>;
}

export function calculateLumpsum(
  amount: number,
  expectedReturnRate: number,
  tenureYears: number
): LumpsumResult {
  const years = Math.max(1, Math.min(40, tenureYears));
  const rate = expectedReturnRate / 100;
  
  const yearlySchedule = [];
  let balance = amount;

  for (let year = 1; year <= years; year++) {
    balance = balance * (1 + rate);
    
    yearlySchedule.push({
      year,
      investmentAmount: amount,
      interestEarned: Math.round(balance - amount),
      endingBalance: Math.round(balance),
    });
  }

  return {
    totalInvestment: amount,
    estimatedReturns: Math.round(balance - amount),
    totalValue: Math.round(balance),
    yearlySchedule,
  };
}

export interface FDResult {
  principal: number;
  interestEarned: number;
  totalValue: number;
  schedule: Array<{
    year: number;
    interestEarned: number;
    endingBalance: number;
  }>;
}

export function calculateFD(
  principal: number,
  rate: number,
  tenureYears: number,
  compoundingFrequency: number = 4 // 4 = Quarterly, 1 = Annually, 12 = Monthly
): FDResult {
  const r = rate / 100;
  const n = compoundingFrequency;
  const t = tenureYears;
  
  const totalValue = principal * Math.pow(1 + r / n, n * t);
  const interestEarned = totalValue - principal;
  
  const schedule = [];
  for (let year = 1; year <= t; year++) {
    const yearEndBalance = principal * Math.pow(1 + r / n, n * year);
    schedule.push({
      year,
      interestEarned: Math.round(yearEndBalance - principal),
      endingBalance: Math.round(yearEndBalance),
    });
  }

  return {
    principal,
    interestEarned: Math.round(interestEarned),
    totalValue: Math.round(totalValue),
    schedule,
  };
}

export interface RDResult {
  totalInvestment: number;
  interestEarned: number;
  totalValue: number;
  schedule: Array<{
    month: number;
    investmentAmount: number;
    interestEarned: number;
    endingBalance: number;
  }>;
}

export function calculateRD(
  monthlyInvestment: number,
  rate: number,
  tenureMonths: number
): RDResult {
  const r = rate / 100;
  const schedule = [];
  let totalInvestment = 0;
  let balance = 0;
  const monthlyRate = Math.expm1(Math.log1p(r / 4) / 3);

  for (let m = 1; m <= tenureMonths; m++) {
    balance = (balance + monthlyInvestment) * (1 + monthlyRate);
    totalInvestment += monthlyInvestment;
    
    schedule.push({
      month: m,
      investmentAmount: totalInvestment,
      interestEarned: Math.round(balance - totalInvestment),
      endingBalance: Math.round(balance),
    });
  }

  return {
    totalInvestment,
    interestEarned: Math.round(balance - totalInvestment),
    totalValue: Math.round(balance),
    schedule: schedule.filter((_, idx) => (idx + 1) % 12 === 0 || idx === tenureMonths - 1),
  };
}

export interface InflationResult {
  initialValue: number;
  adjustedValue: number;
  difference: number;
  schedule: Array<{
    year: number;
    value: number;
  }>;
}

export function calculateInflation(
  amount: number,
  rate: number,
  years: number,
  isFuture: boolean = true
): InflationResult {
  const r = rate / 100;
  let adjustedValue = amount;
  
  const schedule = [];
  for (let year = 1; year <= years; year++) {
    if (isFuture) {
      adjustedValue = amount * Math.pow(1 + r, year);
    } else {
      adjustedValue = amount / Math.pow(1 + r, year);
    }
    schedule.push({
      year,
      value: Math.round(adjustedValue),
    });
  }

  return {
    initialValue: amount,
    adjustedValue: Math.round(adjustedValue),
    difference: Math.round(Math.abs(adjustedValue - amount)),
    schedule,
  };
}

export interface TaxBreakdown {
  regime: "old" | "new";
  grossSalary: number;
  deductions: number;
  taxableIncome: number;
  slabs: Array<{ slab: string; rate: number; tax: number }>;
  cess: number;
  totalTax: number;
  takeHomeMonthly: number;
}

export function calculateSalaryInHand(
  ctc: number,
  basicPercent: number = 50,
  professionalTax: number = 200,
  regime: "old" | "new" = "new",
  deductions80C: number = 150000,
  otherDeductions: number = 50000
): TaxBreakdown {
  const basic = ctc * (basicPercent / 100);
  
  const employeePF = basic * 0.12;
  const employerPF = basic * 0.12;

  const grossSalary = ctc - employerPF;

  const { totalDeductions, taxableIncome, slabs, cess, totalTax } = calculateIncomeTax(
    grossSalary, regime, deductions80C, 0, otherDeductions
  );

  const monthlyGross = grossSalary / 12;
  const monthlyPF = employeePF / 12;
  const monthlyTax = totalTax / 12;
  const monthlyPT = professionalTax;

  const takeHomeMonthly = Math.max(0, monthlyGross - monthlyPF - monthlyTax - monthlyPT);

  return {
    regime,
    grossSalary,
    deductions: totalDeductions,
    taxableIncome,
    slabs,
    cess: Math.round(cess),
    totalTax: Math.round(totalTax),
    takeHomeMonthly: Math.round(takeHomeMonthly),
  };
}

export function calculateGST(
  amount: number,
  rate: number,
  isInclusive: boolean = false
): {
  originalAmount: number;
  gstAmount: number;
  finalAmount: number;
} {
  if (isInclusive) {
    const originalAmount = amount * (100 / (100 + rate));
    const gstAmount = amount - originalAmount;
    return {
      originalAmount: parseFloat(originalAmount.toFixed(2)),
      gstAmount: parseFloat(gstAmount.toFixed(2)),
      finalAmount: amount,
    };
  } else {
    const gstAmount = amount * (rate / 100);
    const finalAmount = amount + gstAmount;
    return {
      originalAmount: amount,
      gstAmount: parseFloat(gstAmount.toFixed(2)),
      finalAmount: parseFloat(finalAmount.toFixed(2)),
    };
  }
}
