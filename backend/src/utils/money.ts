export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatINR(paise: number): string {
  const rupees = paiseToRupees(paise);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const daysInMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, daysInMonth));
  return d;
}

export interface InstallmentSplit {
  no: number;
  dueDate: Date;
  principalPaise: number;
  interestPaise: number;
  totalPaise: number;
  remainingPrincipalPaise: number;
}

/**
 * Generate an amortised repayment plan using integer paise arithmetic.
 * Equated periodic instalment; the final instalment absorbs rounding so totals reconcile.
 */
export function generateAmortisation(
  principalPaise: number,
  annualInterestRate: number,
  tenureMonths: number,
  frequency: 'MONTHLY' | 'QUARTERLY',
  startDate = new Date(),
): { instalments: InstallmentSplit[]; totalInterestPaise: number; totalPayablePaise: number } {
  const periodsPerYear = frequency === 'QUARTERLY' ? 4 : 12;
  const monthsPerPeriod = 12 / periodsPerYear;
  const periods = Math.max(1, Math.round(tenureMonths / monthsPerPeriod));
  const periodicRate = annualInterestRate / 100 / periodsPerYear;

  let emi: number;
  if (periodicRate === 0) {
    emi = Math.round(principalPaise / periods);
  } else {
    const factor = Math.pow(1 + periodicRate, periods);
    emi = Math.round((principalPaise * periodicRate * factor) / (factor - 1));
  }

  const instalments: InstallmentSplit[] = [];
  let remaining = principalPaise;
  let totalInterest = 0;

  for (let i = 1; i <= periods; i += 1) {
    const interest = Math.round(remaining * periodicRate);
    let principal = emi - interest;
    let total = emi;
    if (i === periods || principal >= remaining) {
      principal = remaining;
      total = principal + interest;
    }
    remaining = Math.max(0, remaining - principal);
    totalInterest += interest;
    instalments.push({
      no: i,
      dueDate: addMonths(startDate, i * monthsPerPeriod),
      principalPaise: principal,
      interestPaise: interest,
      totalPaise: total,
      remainingPrincipalPaise: remaining,
    });
  }

  return {
    instalments,
    totalInterestPaise: totalInterest,
    totalPayablePaise: principalPaise + totalInterest,
  };
}
