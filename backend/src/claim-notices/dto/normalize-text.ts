import { TransformFnParams } from 'class-transformer'

export const trimText = ({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? value.trim() : value

export const trimAndUppercaseText = ({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? value.trim().toUpperCase() : value
