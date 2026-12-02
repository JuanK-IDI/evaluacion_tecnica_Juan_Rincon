import { ValidationPipe } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestExpressApplication } from '@nestjs/platform-express'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { createValidationException } from './common/errors/validation-exception.factory'
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter'
import { REQUEST_ID_HEADER, requestIdMiddleware } from './common/middleware/request-id.middleware'
import {
    SWAGGER_PATH,
    securityHeadersMiddleware,
} from './common/middleware/security-headers.middleware'
import { EnvironmentVariables } from './config/env.validation'

export const API_PREFIX = 'api/v1'
export const MAX_JSON_BODY_SIZE = '10kb'
export const CORS_PREFLIGHT_MAX_AGE_SECONDS = 600

const setupSwagger = (app: NestExpressApplication): void => {
    const config = new DocumentBuilder()
        .setTitle('Avisos de siniestro de autos')
        .setDescription('Registro y consulta de avisos de siniestro de pólizas individuales.')
        .setVersion('1.0')
        .build()
    SwaggerModule.setup(SWAGGER_PATH, app, SwaggerModule.createDocument(app, config))
}

export const configureApp = (app: NestExpressApplication): void => {
    const configService = app.get(ConfigService<EnvironmentVariables, true>)
    app.use(requestIdMiddleware)
    app.use(securityHeadersMiddleware)
    app.set('trust proxy', configService.get('TRUST_PROXY_HOPS', { infer: true }))
    app.useBodyParser('json', { limit: MAX_JSON_BODY_SIZE })
    app.setGlobalPrefix(API_PREFIX)
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
            stopAtFirstError: true,
            exceptionFactory: createValidationException,
        }),
    )
    app.useGlobalFilters(new AllExceptionsFilter())
    app.enableCors({
        origin: configService.get('CORS_ORIGIN', { infer: true }),
        methods: ['GET', 'POST'],
        allowedHeaders: ['Content-Type', REQUEST_ID_HEADER],
        exposedHeaders: [REQUEST_ID_HEADER, 'Retry-After'],
        maxAge: CORS_PREFLIGHT_MAX_AGE_SECONDS,
    })
    if (configService.get('NODE_ENV', { infer: true }) !== 'production') {
        setupSwagger(app)
    }
    app.enableShutdownHooks()
}
