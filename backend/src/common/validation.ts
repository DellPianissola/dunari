import {
  BadRequestException,
  type ValidationError,
  ValidationPipe,
} from '@nestjs/common';

export const UNKNOWN_FIELD = 'O pedido tem um campo que não é aceito.';
export const INVALID_REQUEST = 'Pedido inválido.';

const NOT_WHITELISTED = 'whitelistValidation';

export function validationMessages(errors: ValidationError[]): string[] {
  const messages = errors.flatMap((error): string[] => [
    ...Object.entries(error.constraints ?? {}).map(([rule, message]) =>
      rule === NOT_WHITELISTED ? UNKNOWN_FIELD : message,
    ),
    ...validationMessages(error.children ?? []),
  ]);
  return [...new Set(messages)];
}

export function validationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => {
      const messages = validationMessages(errors);
      return new BadRequestException(
        messages.length > 0 ? messages : [INVALID_REQUEST],
      );
    },
  });
}
