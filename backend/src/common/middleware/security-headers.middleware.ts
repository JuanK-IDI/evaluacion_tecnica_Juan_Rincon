import { NextFunction, Request, Response } from 'express'
import helmet from 'helmet'

export const SWAGGER_PATH = 'api/docs'

const jsonRouteHeaders = helmet({
    contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    },
})

const swaggerRouteHeaders = helmet({
    contentSecurityPolicy: {
        useDefaults: false,
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:'],
            frameAncestors: ["'none'"],
        },
    },
})

export const securityHeadersMiddleware = (
    request: Request,
    response: Response,
    next: NextFunction,
) => {
    const isSwaggerRoute = request.path.startsWith(`/${SWAGGER_PATH}`)
    const applyHeaders = isSwaggerRoute ? swaggerRouteHeaders : jsonRouteHeaders
    applyHeaders(request, response, next)
}
