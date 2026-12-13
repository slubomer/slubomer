import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageItems, totalPages } from '../src/lib/pagination.ts'
import { emptyPromiseFilters, hasActivePromiseFilters, parsePromiseFilters, promiseFiltersToParams, toPromiseListParams } from '../src/lib/promiseFilters.ts'
import { hashQuery, promisesHref } from '../src/nav.ts'

test('filters are read from the URL; invalid values are ignored', () => {
  assert.deepEqual(parsePromiseFilters(hashQuery('#/sluby?q=%20dane%20&subject=smer&category=doprava&verdict=porusene&type=zakon&page=3')), {
    q: 'dane', subject: 'smer', category: 'doprava', verdict: 'porusene', type: 'zakon', size: 10, page: 3,
  })
  assert.equal(parsePromiseFilters(hashQuery('#/sluby?size=50')).size, 50)
  // Only the offered page sizes; anything else falls back to 10.
  assert.equal(parsePromiseFilters(hashQuery('#/sluby?size=1000')).size, 10)
  assert.deepEqual(parsePromiseFilters(hashQuery('#/sluby?verdict=v_procese&type=nieco&page=-2')), emptyPromiseFilters)
  assert.deepEqual(parsePromiseFilters(hashQuery('#/sluby')), emptyPromiseFilters)
})

test('links keep a stable parameter order and leave out defaults', () => {
  assert.equal(promisesHref(), '#/sluby')
  assert.equal(promisesHref({ page: 1, q: '  ' }), '#/sluby')
  assert.equal(promisesHref({ verdict: 'porusene', q: 'dane', page: 2, subject: 'smer' }), '#/sluby?q=dane&subject=smer&verdict=porusene&page=2')
  assert.equal(promiseFiltersToParams({ type: 'stavba' }).toString(), 'type=stavba')
  assert.equal(promisesHref({ q: 'dane', size: 20, page: 2 }), '#/sluby?q=dane&size=20&page=2')
  assert.equal(promisesHref({ size: 10 }), '#/sluby')
})

test('active filters and API params', () => {
  assert.equal(hasActivePromiseFilters(emptyPromiseFilters), false)
  assert.equal(hasActivePromiseFilters({ ...emptyPromiseFilters, page: 4 }), false)
  assert.equal(hasActivePromiseFilters({ ...emptyPromiseFilters, q: 'x' }), true)
  assert.equal(hasActivePromiseFilters({ ...emptyPromiseFilters, type: 'vagny' }), true)
  assert.deepEqual(toPromiseListParams({ ...emptyPromiseFilters, category: 'doprava', page: 2 }, 10), {
    q: undefined, subject: undefined, category: 'doprava', verdict: undefined, type: undefined, page: 2, page_size: 10,
  })
})

test('pagination shows gaps like the prototype', () => {
  assert.deepEqual(pageItems(1, 3), [1, 2, 3])
  assert.deepEqual(pageItems(1, 10), [1, 2, 'gap', 10])
  assert.deepEqual(pageItems(5, 10), [1, 'gap', 4, 5, 6, 'gap', 10])
  assert.deepEqual(pageItems(10, 10), [1, 'gap', 9, 10])
  assert.equal(totalPages(0, 10), 1)
  assert.equal(totalPages(23, 10), 3)
})
