import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** Turns the :id of a route into a number, refusing anything but a positive integer. */
@Injectable()
export class ParseProductIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    if (!/^[0-9]{1,15}$/.test(value) || Number(value) < 1) {
      throw new BadRequestException('El id debe ser un entero positivo');
    }
    return Number(value);
  }
}
