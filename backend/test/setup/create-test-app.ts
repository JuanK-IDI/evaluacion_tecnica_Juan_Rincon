import { ConsoleLogger } from '@nestjs/common'
import { NestExpressApplication } from '@nestjs/platform-express'
import { Test } from '@nestjs/testing'
import { getOptionsToken } from '@nestjs/throttler'
import { AppModule } from '../../src/app.module'
import { configureApp } from '../../src/app.setup'
import { Clock } from '../../src/claim-notices/clock'
import { buildRateLimitOptions, RateLimits } from '../../src/common/rate-limit/rate-limit.options'

const GENEROUS_RATE_LIMITS: RateLimits = { readsPerMinute: 10_000, writesPerMinute: 10_000 }

export class TestClock {
    private current = new Date()

    now(): Date {
        return this.current
    }

    setNow(isoInstant: string): void {
        this.current = new Date(isoInstant)
    }
}

export type TestApp = {
    readonly app: NestExpressApplication
    readonly clock: TestClock
}

export const createTestApp = async (rateLimits = GENEROUS_RATE_LIMITS): Promise<TestApp> => {
    const clock = new TestClock()
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(Clock)
        .useValue(clock)
        .overrideProvider(getOptionsToken())
        .useValue(buildRateLimitOptions(rateLimits))
        .compile()
    const app = moduleRef.createNestApplication<NestExpressApplication>({
        logger: new ConsoleLogger(),
    })
    configureApp(app)
    await app.listen(0)
    return { app, clock }
}
