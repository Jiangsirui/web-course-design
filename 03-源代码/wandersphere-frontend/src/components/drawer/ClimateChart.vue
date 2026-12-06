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
  const textColor = isNight ? '#9fb1c8' : '#6f6a60'
  const splitLineColor = isNight ? 'rgba(180,210,245,0.10)' : 'rgba(60,50,36,0.08)'

  const option = {
    animationDuration: 260,
    animationEasing: 'cubicOut',
    tooltip: {
      trigger: 'axis',
      backgroundColor: isNight ? 'rgba(18, 26, 40, 0.94)' : 'rgba(255, 253, 248, 0.96)',
      borderColor: isNight ? 'rgba(160, 198, 245, 0.22)' : 'rgba(166, 124, 55, 0.24)',
      borderWidth: 1,
      textStyle: { color: isNight ? '#eef4fc' : '#1d1a16', fontSize: 12, fontFamily: 'Nunito, SweiGothicSC, PingFang SC, sans-serif' }
    },
    legend: {
      top: 0,
      right: 4,
      itemWidth: 10,
      itemHeight: 8,
      itemGap: 14,
      textStyle: { color: textColor, fontSize: 11, fontFamily: 'Nunito, SweiGothicSC, sans-serif' }
    },
    grid: {
      left: 34,
      right: 36,
      top: 34,
      bottom: 22
    },
    xAxis: {
      type: 'category',
      data: props.climate.months,
      axisLine: { lineStyle: { color: splitLineColor } },
      axisTick: { show: false },
      axisLabel: { color: textColor, fontSize: 10, interval: 1 }
    },
    yAxis: [
      {
        type: 'value',
        name: '°C',
        nameGap: 8,
        nameTextStyle: { color: textColor, fontSize: 10, align: 'right' },
        axisLabel: { color: textColor, fontSize: 10 },
        splitLine: { lineStyle: { color: splitLineColor, type: 'dashed' } }
      },
      {
        type: 'value',
        name: 'mm',
        nameGap: 8,
        nameTextStyle: { color: textColor, fontSize: 10, align: 'left' },
        axisLabel: { color: textColor, fontSize: 10 },
        splitLine: { show: false }
      }
    ],
    series: [
      {
        name: '降水',
        type: 'bar',
        yAxisIndex: 1,
        barWidth: '46%',
        itemStyle: {
          color: isNight ? 'rgba(116, 192, 242, 0.44)' : 'rgba(92, 166, 214, 0.40)',
          borderRadius: [5, 5, 0, 0]
        },
        data: props.climate.rain
      },
      {
        name: '均温',
        type: 'line',
        smooth: 0.44,
        symbol: 'circle',
        symbolSize: 5.5,
        lineStyle: { width: 2.6, color: isNight ? '#f0c476' : '#d88936' },
        itemStyle: { color: isNight ? '#f0c476' : '#d88936' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: isNight ? 'rgba(240, 196, 118, 0.30)' : 'rgba(216, 137, 54, 0.24)' },
            { offset: 1, color: 'rgba(216, 137, 54, 0.02)' }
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
  height: 162px;
}
</style>
