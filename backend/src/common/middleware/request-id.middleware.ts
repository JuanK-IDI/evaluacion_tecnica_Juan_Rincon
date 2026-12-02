import { randomUUID } from 'node:crypto'
import { NextFunction, Request, Response } from 'express'

export const REQUEST_ID_HEADER = 'x-request-id'

const REQUEST_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/

const isValidRequestId = (value: string | undefined): value is string =>
    value !== undefined && REQUEST_ID_PATTERN.test(value)

export const requestIdMiddleware = (request: Request, response: Response, next: NextFunction) => {
    const incomingRequestId = request.header(REQUEST_ID_HEADER)
    const requestId = isValidRequestId(incomingRequestId) ? incomingRequestId : randomUUID()
    request.headers[REQUEST_ID_HEADER] = requestId
    response.setHeader(REQUEST_ID_HEADER, requestId)
    next()
}
