import { ExecutionContext } from '@nestjs/common'
import { ThrottlerModuleOptions } from '@nestjs/throttler'
import { Request } from 'express'

export const RATE_LIMIT_WINDOW_MILLISECONDS = 60_000

const STANDARD_HEADERS_THROTTLER_NAME = 'default'

const READ_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS'])

export type RateLimits = {
    readonly readsPerMinute: number
    readonly writesPerMinute: number
}

export const isReadRequest = (method: string): boolean => READ_METHODS.has(method.toUpperCase())

export const buildRateLimitOptions = (rateLimits: RateLimits): ThrottlerModuleOptions => ({
    throttlers: [
        {
            name: STANDARD_HEADERS_THROTTLER_NAME,
            ttl: RATE_LIMIT_WINDOW_MILLISECONDS,
            limit: (context: ExecutionContext) => {
                const { method } = context.switchToHttp().getRequest<Request>()
                return isReadRequest(method)
                    ? rateLimits.readsPerMinute
                    : rateLimits.writesPerMinute
            },
        },
    ],
})
