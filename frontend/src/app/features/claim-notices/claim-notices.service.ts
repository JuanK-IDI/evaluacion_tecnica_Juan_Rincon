import { HttpClient, HttpParams, HttpResponse, HttpStatusCode } from '@angular/common/http'
import { inject, Injectable } from '@angular/core'
import { map, Observable } from 'rxjs'
import { environment } from '../../../environments/environment'
import { retryTransientErrors } from '../../core/retry-transient-errors'
import {
    ClaimNotice,
    ClaimNoticesPage,
    CreateClaimNoticeRequest,
    PAGE_SIZE,
    RegisterClaimNoticeResult,
} from './claim-notices.models'

const toRegisterResult = (response: HttpResponse<ClaimNotice>): RegisterClaimNoticeResult => {
    if (!response.body) {
        throw new Error('Claim notice response without body')
    }
    return { claimNotice: response.body, isReplay: response.status === HttpStatusCode.Ok }
}

@Injectable({ providedIn: 'root' })
export class ClaimNoticesService {
    private readonly http = inject(HttpClient)

    listClaimNotices(policyNumber: string, cursor?: string): Observable<ClaimNoticesPage> {
        const params = new HttpParams({
            fromObject: cursor ? { limite: PAGE_SIZE, cursor } : { limite: PAGE_SIZE },
        })
        return this.http
            .get<ClaimNoticesPage>(this.claimNoticesUrl(policyNumber), { params })
            .pipe(retryTransientErrors())
    }

    registerClaimNotice(
        policyNumber: string,
        request: CreateClaimNoticeRequest,
    ): Observable<RegisterClaimNoticeResult> {
        return this.http
            .post<ClaimNotice>(this.claimNoticesUrl(policyNumber), request, { observe: 'response' })
            .pipe(map(toRegisterResult))
    }

    private claimNoticesUrl(policyNumber: string): string {
        return `${environment.apiBaseUrl}/polizas/${encodeURIComponent(policyNumber)}/avisos`
    }
}
