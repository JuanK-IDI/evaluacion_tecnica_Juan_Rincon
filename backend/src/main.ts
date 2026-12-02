import { ConsoleLogger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { configureApp } from './app.setup'
import { EnvironmentVariables } from './config/env.validation'

const bootstrap = async (): Promise<void> => {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, {
        logger: new ConsoleLogger({ json: true }),
    })
    configureApp(app)
    const configService = app.get(ConfigService<EnvironmentVariables, true>)
    await app.listen(configService.get('PORT', { infer: true }))
}

void bootstrap()
