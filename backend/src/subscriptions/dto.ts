import { IsIn } from 'class-validator';
import { PLANS, type Plan } from './domain/plans';

const PLAN_REQUIRED = 'Escolha um dos planos oferecidos.';

export class CheckoutDto {
  @IsIn(PLANS, { message: PLAN_REQUIRED })
  plan!: Plan;
}
