import { describe, expect, it } from 'vitest'
import { openRouterBatch } from './router-review-batch'

const unit = '40000000-0000-4000-8000-000000000001'
const batchId = '40000000-0000-4000-8000-000000000002'
const item = '40000000-0000-4000-8000-000000000003'
const dcm = new Uint8Array(140); dcm.set(new TextEncoder().encode('DICM'), 128)
function fixture(size = dcm.length) {
  const json=new TextEncoder().encode(JSON.stringify({version:1,unitId:unit,batchId,items:[{id:item,size}]}))
  const prefix=new Uint8Array(12);prefix.set(new TextEncoder().encode('CSRB001\n'));new DataView(prefix.buffer).setUint32(8,json.length,true)
  return new File([prefix,json,dcm],'teste.csrlote')
}
describe('revisão dos lotes do Router', () => {
  it('preserva os bytes da instância e os identificadores nas tentativas de envio', async () => {
    const batch=await openRouterBatch(fixture(),[unit])
    expect(batch.unitId).toBe(unit);expect(batch.plan).toEqual({id:batchId,items:[item]})
    expect(new Uint8Array(await batch.files[0]!.arrayBuffer())).toEqual(dcm)
  })
  it('recusa uma unidade sem acesso e um lote truncado', async () => {
    await expect(openRouterBatch(fixture(),[])).rejects.toThrow('fora do seu acesso')
    await expect(openRouterBatch(fixture(150),[unit])).rejects.toThrow('incompleto')
  })
})
