import { Type, applyDecorators } from '@nestjs/common';
import { ApiExtraModels, ApiProperty, ApiResponse, getSchemaPath } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: false })
  success!: false;

  @ApiProperty({ example: 'Validation failed' })
  message!: string;

  @ApiProperty({ type: [String], example: ['email must be an email'] })
  errors!: unknown[];
}

export class PageMeta {
  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;
}

interface EnvelopeOptions {
  status?: number;
  description?: string;
  paginated?: boolean;
  isArray?: boolean;
}

export function ApiEnvelope(model: Type<unknown>, options: EnvelopeOptions = {}): MethodDecorator {
  const ref = { $ref: getSchemaPath(model) };
  let data: Record<string, unknown> = ref;
  if (options.paginated) {
    data = {
      type: 'object',
      properties: {
        items: { type: 'array', items: ref },
        total: { type: 'number', example: 42 },
        page: { type: 'number', example: 1 },
        limit: { type: 'number', example: 20 },
      },
    };
  } else if (options.isArray) {
    data = { type: 'array', items: ref };
  }
  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status: options.status ?? 200,
      description: options.description ?? 'Success envelope',
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Success' },
          data,
        },
      },
    }),
  );
}

export const ApiErrors = (): ClassDecorator & MethodDecorator =>
  applyDecorators(
    ApiResponse({ status: 400, description: 'Validation or business-rule error', type: ErrorResponseDto }),
    ApiResponse({ status: 401, description: 'Missing, invalid or revoked token', type: ErrorResponseDto }),
    ApiResponse({ status: 404, description: 'Resource not found', type: ErrorResponseDto }),
    ApiResponse({ status: 409, description: 'Conflict with existing state', type: ErrorResponseDto }),
  );