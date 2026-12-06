import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { buildErrorResponse, GENERIC_ERROR_MESSAGE } from './error-response';

const ID = 'req-1';

describe('buildErrorResponse — expected errors', () => {
  it('keeps the message and adds the request id', () => {
    const { status, body, unexpected } = buildErrorResponse(
      new NotFoundException('El producto 9 no existe'),
      ID,
      false,
    );
    expect(status).toBe(404);
    expect(body).toEqual({
      statusCode: 404,
      message: 'El producto 9 no existe',
      error: 'Not Found',
      requestId: ID,
    });
    expect(unexpected).toBeUndefined();
  });

  it('keeps the list of messages of a validation error', () => {
    const { body } = buildErrorResponse(
      new BadRequestException(['upcCode es obligatorio', 'otro']),
      ID,
      false,
    );
    expect(body.message).toEqual(['upcCode es obligatorio', 'otro']);
    expect(body.statusCode).toBe(400);
  });

  it('shows the same message in production', () => {
    const { body } = buildErrorResponse(
      new ConflictException('El código ya existe'),
      ID,
      true,
    );
    expect(body.message).toBe('El código ya existe');
    expect(body.requestId).toBe(ID);
  });

  it('handles an exception built from a plain string', () => {
    const { body } = buildErrorResponse(
      new NotFoundException('Cannot GET /x'),
      ID,
      false,
    );
    expect(body.message).toBe('Cannot GET /x');
  });
});

describe('buildErrorResponse — unexpected errors', () => {
  const failure = Object.assign(new Error('duplicate key value'), {
    detail: 'Key (upc_code)=(1) already exists.',
    stack: 'Error: duplicate key value\n    at secret/path.ts:1',
  });

  it('shows the technical message and the database detail outside production', () => {
    const { status, body } = buildErrorResponse(failure, ID, false);
    expect(status).toBe(500);
    expect(body.message).toBe('duplicate key value');
    expect(body.detail).toBe('Key (upc_code)=(1) already exists.');
    expect(body.requestId).toBe(ID);
  });

  it('never includes the stack trace', () => {
    const text = JSON.stringify(buildErrorResponse(failure, ID, false).body);
    expect(text).not.toContain('secret/path.ts');
    expect(text).not.toContain('at ');
  });

  it('hides the message and the detail in production', () => {
    const { body } = buildErrorResponse(failure, ID, true);
    expect(body.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(body.detail).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('duplicate key');
    expect(body.requestId).toBe(ID);
  });

  it('hands the original error back so it can be logged in full', () => {
    expect(buildErrorResponse(failure, ID, true).unexpected).toBe(failure);
  });

  it('copes with something that is not an Error', () => {
    const { body } = buildErrorResponse('texto suelto', ID, false);
    expect(body.message).toBe('texto suelto');
    expect(buildErrorResponse(null, ID, false).body.message).toBe('null');
  });
});
