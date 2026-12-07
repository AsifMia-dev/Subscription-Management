import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AllExceptionsFilter } from './all-exceptions.filter';

function createHost(request: Partial<Request>, response: Partial<Response>) {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as ArgumentsHost;
}

describe('AllExceptionsFilter', () => {
  it('returns the documented error response shape', () => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const request = {
      originalUrl: '/api/v1/test',
      url: '/api/v1/test',
    } as Request;
    const response = { status } as unknown as Response;

    const filter = new AllExceptionsFilter();
    filter.catch(
      new BadRequestException('invalid input'),
      createHost(request, response),
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'Bad Request',
      message: 'invalid input',
      path: '/api/v1/test',
      timestamp: expect.any(String),
    });
  });
});
