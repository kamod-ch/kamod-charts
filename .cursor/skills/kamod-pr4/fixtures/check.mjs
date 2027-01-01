import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {parseChartSpec, prepareChartSpecData} from '@kamod-ch/charts/spec'
import {parseDashboardSpec, prepareDashboardData, createDashboardFilterController, resolveDashboardFilterSelection} from '@kamod-ch/charts/dashboard'
const read = name => JSON.parse(readFileSync(new URL(name,import.meta.url),"utf8"))
const rows = read('rows.json')
const input = JSON.stringify(rows)
const spec = parseChartSpec(read('chart.v1.json'))
const dash = parseDashboardSpec(read('dashboard.v1.json'))
assert.ok(spec.ok,JSON.stringify(spec.issues))
assert.ok(dash.ok,JSON.stringify(dash.issues))
assert.deepEqual(dash.spec.panels[1].chart,spec.spec)
const projection = p => p.rows.map(r=>[r.year,r.total,r.valid,r.expected])
const result = prepareChartSpecData(rows,spec.spec)
const expected = [[2024,100,3,3],[2025,80,2,3],[2026,160,3,3]]
assert.deepEqual(projection(result),expected)
assert.deepEqual(result.sourceIndices,[[0,1,2],[3,4,5],[6,7,8]])
const control=createDashboardFilterController(dash.spec.filters)
const prepare=()=>{
 const r=prepareDashboardData(dash.spec,{charging:rows},undefined,control.getSnapshot().filters)
 assert.ok(r.ok,r.message)
 return r.panels
}
const [ranking,trend]=prepare()
assert.deepEqual(projection(trend),expected)
assert.deepEqual(ranking.sourceIndices,[[6],[7],[8]])
for (const [idx,canton,values] of [[0,"ZH",[60,75,90]],[1,"BE",[40,null,60]],[2,"TI",[0,5,10]]]){
 const criteria=resolveDashboardFilterSelection(dash.spec.filters[0],ranking,rows,idx)
 assert.deepEqual(criteria,{type:"eq",value:canton})
 control.setFilter("region",criteria)
 const panel=prepare()[1]
 assert.deepEqual(panel.sourceIndices,[[idx],[idx+3],[idx+6]])
 assert.deepEqual(panel.rows.map(r=>r.valid===r.expected?r.total:null),values)
 control.clear()
 assert.deepEqual(projection(prepare()[1]),expected)
}
assert.equal(JSON.stringify(rows),input)
console.log("OK · v1, 9 rows, lineage, all 3 filters, incomplete sum, reset")
