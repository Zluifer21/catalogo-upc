import { cleanProductInput, validateProduct } from './product-validation';

const VALID = {
  upcCode: '010433218194',
  upcDescription: 'Leche entera',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

describe('validateProduct', () => {
  it('accepts a valid product', () => {
    expect(validateProduct(VALID)).toEqual({});
  });

  it('marks every missing required field', () => {
    expect(
      validateProduct({
        upcCode: '',
        upcDescription: '',
        categoryCode: '',
        subCategoryCode: '',
      }),
    ).toEqual({
      upcCode: 'El UPC es obligatorio.',
      upcDescription: 'La descripción es obligatoria.',
      categoryCode: 'La categoría es obligatoria.',
      subCategoryCode: 'La subcategoría es obligatoria.',
    });
  });

  it.each(['4.24E+11', '32871O122691', '10433218194', '0104332181944'])(
    'refuses the UPC %s',
    (upcCode) => {
      expect(validateProduct({ ...VALID, upcCode }).upcCode).toBe(
        'El UPC debe tener exactamente 12 dígitos.',
      );
    },
  );

  it('keeps the leading zero', () => {
    expect(cleanProductInput(VALID).upcCode).toBe('010433218194');
  });

  it('treats a blank description as missing', () => {
    expect(validateProduct({ ...VALID, upcDescription: '   ' })).toEqual({
      upcDescription: 'La descripción es obligatoria.',
    });
  });

  it('accepts 200 characters and refuses 201', () => {
    expect(
      validateProduct({ ...VALID, upcDescription: 'a'.repeat(200) }),
    ).toEqual({});
    expect(
      validateProduct({ ...VALID, upcDescription: 'a'.repeat(201) })
        .upcDescription,
    ).toMatch(/200 caracteres/);
  });

  it('ignores the spaces around the UPC and the description', () => {
    expect(
      validateProduct({
        ...VALID,
        upcCode: ' 010433218194 ',
        upcDescription: ' Leche ',
      }),
    ).toEqual({});
    expect(cleanProductInput({ ...VALID, upcDescription: ' Leche ' })).toEqual({
      ...VALID,
      upcDescription: 'Leche',
    });
  });
});
