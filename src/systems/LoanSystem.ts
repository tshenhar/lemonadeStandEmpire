import { GameState, LoanState } from '../types/GameState';

export class LoanSystem {
  static generateOffer(state: GameState): { amount: number; interestRate: number; repaymentRate: number } {
    const amount = Math.min(20 + state.day * 5, 150);
    return {
      amount: Math.round(amount * 100) / 100,
      interestRate: 0.10,
      repaymentRate: 0.30,
    };
  }

  static applyDailyInterest(loan: LoanState): LoanState {
    const interest = loan.balance * loan.interestRate;
    return {
      ...loan,
      balance: Math.round((loan.balance + interest) * 100) / 100,
    };
  }

  static makeRepayment(loan: LoanState, dailyRevenue: number): { updatedLoan: LoanState | null; amountPaid: number } {
    const payment = Math.min(
      Math.round(dailyRevenue * loan.repaymentRate * 100) / 100,
      loan.balance,
    );
    const newBalance = Math.round((loan.balance - payment) * 100) / 100;
    if (newBalance <= 0) {
      return { updatedLoan: null, amountPaid: payment };
    }
    return {
      updatedLoan: { ...loan, balance: newBalance },
      amountPaid: payment,
    };
  }

  static checkDefault(loan: LoanState): boolean {
    return loan.balance > loan.principal * 3;
  }

  static payOff(loan: LoanState, cash: number): { updatedLoan: null; remainingCash: number } | null {
    if (cash < loan.balance) return null;
    return {
      updatedLoan: null,
      remainingCash: Math.round((cash - loan.balance) * 100) / 100,
    };
  }
}
