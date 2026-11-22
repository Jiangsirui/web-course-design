<template>
  <div ref="chartRef" class="climate-chart"></div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import * as echarts from 'echarts'

const props = defineProps({
  climate: { type: Object, required: true },
  theme: { type: String, default: 'day' }
})

const chartRef = ref(null)
let chartInstance = null

function renderChart() {
  if (!chartRef.value || !props.climate) return
  if (!chartInstance) {
    chartInstance = echarts.init(chartRef.value)
  }

  const isNight = props.theme === 'night'
  const textColor = isNight ? '#b5c7dc' : '#586a7d'
  const splitLineColor = isNight ? 'rgba(180,210,245,0.12)' : 'rgba(120,148,175,0.14)'

  const option = {
    tooltip: {
      trigger: 'axis',
      backgroundColor: isNight ? 'rgba(20, 32, 52, 0.92)' : 'rgba(255, 255, 255, 0.94)',
      borderColor: isNight ? 'rgba(140, 185, 235, 0.28)' : 'rgba(45, 114, 152, 0.18)',
      textStyle: { color: isNight ? '#eef4fc' : '#1a2430', fontSize: 12 }
    },
    legend: {
      top: 0,
      left: 'center',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 18,
      textStyle: { color: textColor, fontSize: 11 }
    },
    grid: {
      left: 36,
      right: 38,
      top: 42,
      bottom: 22
    },
    xAxis: {
      type: 'category',
      data: props.climate.months,
      axisLine: { lineStyle: { color: splitLineColor } },
      axisLabel: { color: textColor, fontSize: 10, interval: 1 }
    },
    yAxis: [
      {
        type: 'value',
        name: '°C',
        nameGap: 10,
        nameTextStyle: { color: textColor, fontSize: 10, align: 'right' },
        axisLabel: { color: textColor, fontSize: 10 },
        splitLine: { lineStyle: { color: splitLineColor, type: 'dashed' } }
      },
      {
        type: 'value',
        name: 'mm',
        nameGap: 10,
        nameTextStyle: { color: textColor, fontSize: 10, align: 'left' },
        axisLabel: { color: textColor, fontSize: 10 },
        splitLine: { show: false }
      }
    ],
    series: [
      {
        name: '降水量',
        type: 'bar',
        yAxisIndex: 1,
        barWidth: '46%',
        itemStyle: {
          color: isNight ? 'rgba(108, 184, 230, 0.34)' : 'rgba(104, 174, 214, 0.32)',
          borderRadius: [4, 4, 0, 0]
        },
        data: props.climate.rain
      },
      {
        name: '平均气温',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { width: 2.5, color: '#d48d59' },
        itemStyle: { color: '#d48d59' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(212, 141, 89, 0.28)' },
            { offset: 1, color: 'rgba(212, 141, 89, 0.02)' }
          ])
        },
        data: props.climate.temp
      }
    ]
  }

  chartInstance.setOption(option)
}

function handleResize() {
  chartInstance?.resize()
}

watch(() => [props.climate, props.theme], () => renderChart(), { deep: true })

onMounted(() => {
  renderChart()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  chartInstance?.dispose()
})
</script>

<style scoped>
.climate-chart {
  width: 100%;
  height: 168px;
}
</style>
