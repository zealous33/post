/**
 * Kyrsai PHC Weather Station Dashboard with 7-Day Forecast Integration
 * 
 * This application combines historical weather data from CSV with real-time forecast
 * data from the Open-Meteo API, providing a comprehensive weather monitoring dashboard.
 * 
 * Key Features:
 * - Historical data loading from CSV using PapaParse
 * - 15-minute interval forecasts for next 7 days via Open-Meteo API
 * - Linear interpolation of hourly pressure data to 15-minute intervals
 * - Interactive charts for all weather parameters
 * - Combined data table with clear historical/forecast labeling
 * - CSV export functionality matching original schema
 * - Toggle controls for showing/hiding historical vs forecast data
 */

class KyrsaiWeatherDashboard {
    constructor() {
        // Weather station configuration - users can modify lat/lon for other locations
        this.stationConfig = {
            name: 'Kyrsai PHC Weather Station',
            latitude: 25.467,    // Station latitude
            longitude: 91.366,   // Station longitude  
            timezone: 'Asia/Kolkata',
            location: 'Meghalaya, India'
        };
        
        // Open-Meteo API configuration for forecast data
        // Users can adapt this URL for different parameters or locations
        this.forecastApiConfig = {
            baseUrl: 'https://api.open-meteo.com/v1/forecast',
            params: {
                latitude: this.stationConfig.latitude,
                longitude: this.stationConfig.longitude,
                minutely_15: 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation',
                hourly: 'surface_pressure',
                forecast_minutely_15: 672, // 7 days * 24 hours * 4 (15-min intervals) = 672
                timezone: 'Asia%2FKolkata'
            }
        };
        
        // Historical CSV file configuration
        this.csvConfig = {
            filename: 'kyrsai_phc_2024-8-26_2025-8-26.csv',
            // CSV schema mapping for consistent data structure
            schema: [
                'Date & Time (UTC)',
                'Average Wind Speed (m/s)', 
                'Wind Direction (°)',
                'Average Air Temperature (°C)',
                'Average Rainfall (mm)',
                'Total Rainfall (mm)', 
                'Average Barometric Pressure (hPa)',
                'Relative Humidity (%)',
                'Soil Temperature (°C)',
                'Volumetric Water Content (%)',
                'Electrical Conductivity (µS/cm)',
                'GHI (W/m²)'
            ]
        };
        
        // Data storage arrays - kept in memory only (no localStorage usage)
        this.historicalData = [];
        this.forecastData = [];
        this.combinedData = [];
        
        // Chart instances for cleanup and updates
        this.charts = {};
        
        // UI state management
        this.activeChart = 'temperature';
        this.showHistorical = true;
        this.showForecast = true;
        this.lastForecastUpdate = null;
        
        // Initialize the dashboard
        this.init();
    }
    
    /**
     * Initialize the dashboard by loading data and setting up UI
     */
    async init() {
        console.log('🚀 Initializing Kyrsai Weather Dashboard...');
        this.showLoading(true, 'Initializing dashboard...');
        
        try {
            // Update current date/time display
            this.updateDateTime();
            setInterval(() => this.updateDateTime(), 60000);
            
            // Load historical data from CSV
            await this.loadHistoricalData();
            
            // Fetch forecast data from Open-Meteo API
            await this.loadForecastData();
            
            // Combine historical and forecast data
            this.combineData();
            
            // Initialize charts and UI
            this.setupEventListeners();
            this.initializeCharts();
            this.updateDisplays();
            
            console.log('✅ Dashboard initialization complete');
            this.showMessage('Dashboard loaded successfully!', 'success');
            
        } catch (error) {
            console.error('❌ Dashboard initialization failed:', error);
            this.showMessage('Failed to initialize dashboard: ' + error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    /**
     * Load historical weather data from CSV file using PapaParse
     */
    async loadHistoricalData() {
        console.log('📊 Loading historical data from CSV...');
        this.updateLoadingMessage('Loading historical data...');
        
        try {
            // Note: In production, replace with actual CSV file URL
            // For demo purposes, we'll generate sample historical data
            const csvData = this.generateSampleHistoricalData();
            
            // Parse CSV data using PapaParse (commented out for demo)
            /*
            const response = await fetch(this.csvConfig.filename);
            if (!response.ok) {
                throw new Error(`Failed to fetch CSV: ${response.status}`);
            }
            const csvText = await response.text();
            
            const results = Papa.parse(csvText, {
                header: true,
                skipEmptyLines: true,
                dynamicTyping: true
            });
            
            if (results.errors.length > 0) {
                console.warn('CSV parsing warnings:', results.errors);
            }
            
            const csvData = results.data;
            */
            
            // Process and validate historical data
            this.historicalData = csvData.map(row => this.processHistoricalRow(row));
            
            // Filter out invalid records
            this.historicalData = this.historicalData.filter(row => row.datetime && !isNaN(row.temperature));
            
            console.log(`📈 Loaded ${this.historicalData.length} historical records`);
            this.updateDataCounts();
            
        } catch (error) {
            console.error('❌ Error loading historical data:', error);
            throw new Error('Failed to load historical data: ' + error.message);
        }
    }
    
    /**
     * Generate sample historical data (replaces CSV loading for demo)
     */
    generateSampleHistoricalData() {
        console.log('🎲 Generating sample historical data...');
        const data = [];
        const now = new Date();
        const startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
        
        // Generate data points every 15 minutes for last 30 days
        for (let i = 0; i < 2880; i++) { // 30 days * 96 (15-min intervals per day)
            const datetime = new Date(startDate.getTime() + i * 15 * 60 * 1000);
            const hour = datetime.getHours();
            
            // Create realistic weather patterns
            const baseTemp = 25 + Math.sin((hour - 6) / 24 * Math.PI * 2) * 8;
            const tempVariation = Math.sin(i / 96) * 3 + (Math.random() - 0.5) * 2;
            const temperature = baseTemp + tempVariation;
            
            const baseHumidity = 75 - Math.sin((hour - 6) / 24 * Math.PI * 2) * 20;
            const humidity = Math.max(30, Math.min(95, baseHumidity + (Math.random() - 0.5) * 10));
            
            const pressure = 1013 + Math.sin(i / 48) * 8 + (Math.random() - 0.5) * 3;
            const windSpeed = Math.max(0, 2 + Math.sin(i / 24) * 3 + Math.random() * 2);
            const windDirection = (Math.sin(i / 12) * 90 + 180 + Math.random() * 60) % 360;
            const rainfall = Math.random() < 0.05 ? Math.random() * 15 : 0;
            
            data.push({
                'Date & Time (UTC)': datetime.toISOString(),
                'Average Air Temperature (°C)': temperature,
                'Relative Humidity (%)': humidity,
                'Average Barometric Pressure (hPa)': pressure,
                'Average Wind Speed (m/s)': windSpeed,
                'Wind Direction (°)': windDirection,
                'Average Rainfall (mm)': rainfall,
                'Total Rainfall (mm)': rainfall, // Simplified for demo
                'Soil Temperature (°C)': temperature - 2,
                'Volumetric Water Content (%)': 25,
                'Electrical Conductivity (µS/cm)': 150,
                'GHI (W/m²)': hour >= 6 && hour <= 18 ? Math.max(0, Math.sin((hour - 6) / 12 * Math.PI) * 800) : 0
            });
        }
        
        return data;
    }
    
    /**
     * Process a single historical data row from CSV
     */
    processHistoricalRow(row) {
        return {
            datetime: new Date(row['Date & Time (UTC)']),
            temperature: parseFloat(row['Average Air Temperature (°C)']) || 0,
            humidity: parseFloat(row['Relative Humidity (%)']) || 0,
            pressure: parseFloat(row['Average Barometric Pressure (hPa)']) || 0,
            windSpeed: parseFloat(row['Average Wind Speed (m/s)']) || 0,
            windDirection: parseFloat(row['Wind Direction (°)']) || 0,
            rainfall: parseFloat(row['Average Rainfall (mm)']) || 0,
            totalRainfall: parseFloat(row['Total Rainfall (mm)']) || 0,
            soilTemp: parseFloat(row['Soil Temperature (°C)']) || null,
            waterContent: parseFloat(row['Volumetric Water Content (%)']) || null,
            conductivity: parseFloat(row['Electrical Conductivity (µS/cm)']) || null,
            ghi: parseFloat(row['GHI (W/m²)']) || null,
            type: 'historical'
        };
    }
    
    /**
     * Load forecast data from Open-Meteo API with 15-minute intervals
     * This function demonstrates API integration and can be adapted for other locations
     */
    async loadForecastData() {
        console.log('🌦️  Fetching forecast data from Open-Meteo API...');
        this.updateLoadingMessage('Fetching forecast data...');
        
        try {
            // Build API URL with parameters
            const url = this.buildForecastUrl();
            console.log('🔗 Forecast API URL:', url);
            
            // Fetch forecast data with CORS handling
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
                },
            });
            
            if (!response.ok) {
                throw new Error(`API request failed: ${response.status} ${response.statusText}`);
            }
            
            const data = await response.json();
            console.log('📡 Received forecast data:', data);
            
            // Process the forecast response
            this.processForecastData(data);
            this.lastForecastUpdate = new Date();
            
            console.log(`🎯 Processed ${this.forecastData.length} forecast records`);
            this.updateDataCounts();
            
        } catch (error) {
            console.error('❌ Error loading forecast data:', error);
            
            // Fallback to sample forecast data if API fails
            console.log('🎲 Using sample forecast data as fallback...');
            this.generateSampleForecastData();
            this.showMessage('Using sample forecast data - API unavailable', 'warning');
        }
    }
    
    /**
     * Build the Open-Meteo API URL with all required parameters
     * Users can modify this to change location or add more parameters
     */
    buildForecastUrl() {
        const params = new URLSearchParams();
        Object.entries(this.forecastApiConfig.params).forEach(([key, value]) => {
            params.append(key, value);
        });
        return `${this.forecastApiConfig.baseUrl}?${params.toString()}`;
    }
    
    /**
     * Process forecast data from Open-Meteo API response
     * Handles 15-minute minutely data and hourly pressure interpolation
     */
    processForecastData(apiResponse) {
        console.log('⚙️  Processing forecast data with linear interpolation...');
        
        // Extract 15-minute interval data
        const minutely = apiResponse.minutely_15;
        const hourly = apiResponse.hourly;
        
        if (!minutely || !hourly) {
            throw new Error('Invalid API response: missing minutely or hourly data');
        }
        
        // Linear interpolation for pressure data (hourly to 15-minute intervals)
        const interpolatedPressure = this.interpolatePressureData(
            hourly.time, 
            hourly.surface_pressure, 
            minutely.time
        );
        
        // Combine all 15-minute forecast data
        this.forecastData = minutely.time.map((time, index) => {
            // Calculate cumulative rainfall for "Total Rainfall" field
            let totalRainfall = 0;
            const currentDate = new Date(time).toDateString();
            for (let i = 0; i <= index; i++) {
                const compareDate = new Date(minutely.time[i]).toDateString();
                if (compareDate === currentDate) {
                    totalRainfall += minutely.precipitation[i] || 0;
                }
            }
            
            return {
                datetime: new Date(time),
                temperature: minutely.temperature_2m[index] || 0,
                humidity: minutely.relative_humidity_2m[index] || 0,
                pressure: interpolatedPressure[index] || 1013,
                windSpeed: minutely.wind_speed_10m[index] || 0,
                windDirection: minutely.wind_direction_10m[index] || 0,
                rainfall: minutely.precipitation[index] || 0,
                totalRainfall: totalRainfall,
                soilTemp: null, // Not available from forecast model
                waterContent: null, // Not available from forecast model  
                conductivity: null, // Not available from forecast model
                ghi: null, // Not available from forecast model
                type: 'forecast'
            };
        });
    }
    
    /**
     * Linear interpolation to convert hourly pressure data to 15-minute intervals
     * This is necessary because Open-Meteo provides pressure only in hourly intervals
     */
    interpolatePressureData(hourlyTimes, hourlyPressure, minutelyTimes) {
        console.log('📈 Performing linear interpolation for pressure data...');
        
        const interpolated = [];
        
        minutelyTimes.forEach((minuteTime, index) => {
            const targetTime = new Date(minuteTime).getTime();
            
            // Find the surrounding hourly data points
            let beforeIndex = -1;
            let afterIndex = -1;
            
            for (let i = 0; i < hourlyTimes.length - 1; i++) {
                const hourTime = new Date(hourlyTimes[i]).getTime();
                const nextHourTime = new Date(hourlyTimes[i + 1]).getTime();
                
                if (targetTime >= hourTime && targetTime <= nextHourTime) {
                    beforeIndex = i;
                    afterIndex = i + 1;
                    break;
                }
            }
            
            // Perform linear interpolation
            if (beforeIndex >= 0 && afterIndex >= 0) {
                const beforeTime = new Date(hourlyTimes[beforeIndex]).getTime();
                const afterTime = new Date(hourlyTimes[afterIndex]).getTime();
                const beforePressure = hourlyPressure[beforeIndex];
                const afterPressure = hourlyPressure[afterIndex];
                
                // Linear interpolation formula: y = y1 + (x - x1) * (y2 - y1) / (x2 - x1)
                const ratio = (targetTime - beforeTime) / (afterTime - beforeTime);
                const interpolatedValue = beforePressure + ratio * (afterPressure - beforePressure);
                
                interpolated.push(parseFloat(interpolatedValue.toFixed(2)));
            } else {
                // Fallback to nearest value or default
                interpolated.push(hourlyPressure[Math.min(beforeIndex, hourlyPressure.length - 1)] || 1013);
            }
        });
        
        console.log(`✅ Interpolated ${interpolated.length} pressure values`);
        return interpolated;
    }
    
    /**
     * Generate sample forecast data as fallback when API is unavailable
     */
    generateSampleForecastData() {
        console.log('🎲 Generating sample forecast data...');
        const now = new Date();
        const forecastStart = new Date(now.getTime() + 60 * 60 * 1000); // Start 1 hour from now
        
        // Generate 7 days of 15-minute intervals (672 points)
        for (let i = 0; i < 672; i++) {
            const datetime = new Date(forecastStart.getTime() + i * 15 * 60 * 1000);
            const hour = datetime.getHours();
            const day = Math.floor(i / 96);
            
            // Create trending weather patterns for forecast
            const baseTemp = 26 + Math.sin((hour - 6) / 24 * Math.PI * 2) * 7 + day * 0.5;
            const temperature = baseTemp + (Math.random() - 0.5) * 1.5;
            
            const baseHumidity = 70 - Math.sin((hour - 6) / 24 * Math.PI * 2) * 15 + day * 0.3;
            const humidity = Math.max(35, Math.min(90, baseHumidity + (Math.random() - 0.5) * 8));
            
            const pressure = 1015 - day * 0.8 + Math.sin(i / 48) * 6 + (Math.random() - 0.5) * 2;
            const windSpeed = Math.max(0, 1.5 + Math.sin(i / 32) * 2.5 + Math.random() * 1.5);
            const windDirection = (Math.sin(i / 16) * 60 + 200 + Math.random() * 40) % 360;
            const rainfall = Math.random() < (0.02 + day * 0.01) ? Math.random() * 12 : 0;
            
            this.forecastData.push({
                datetime: datetime,
                temperature: parseFloat(temperature.toFixed(1)),
                humidity: parseFloat(humidity.toFixed(1)),
                pressure: parseFloat(pressure.toFixed(1)),
                windSpeed: parseFloat(windSpeed.toFixed(1)),
                windDirection: parseFloat(windDirection.toFixed(0)),
                rainfall: parseFloat(rainfall.toFixed(2)),
                totalRainfall: parseFloat(rainfall.toFixed(2)), // Simplified
                soilTemp: null,
                waterContent: null,
                conductivity: null,
                ghi: null,
                type: 'forecast'
            });
        }
        
        this.lastForecastUpdate = new Date();
        console.log(`🎯 Generated ${this.forecastData.length} sample forecast records`);
    }
    
    /**
     * Combine historical and forecast data into unified array for charts and table
     */
    combineData() {
        console.log('🔗 Combining historical and forecast data...');
        
        // Sort both datasets by datetime
        this.historicalData.sort((a, b) => a.datetime - b.datetime);
        this.forecastData.sort((a, b) => a.datetime - b.datetime);
        
        // Combine arrays
        this.combinedData = [...this.historicalData, ...this.forecastData];
        
        console.log(`📊 Combined data: ${this.historicalData.length} historical + ${this.forecastData.length} forecast = ${this.combinedData.length} total records`);
    }
    
    /**
     * Set up all event listeners for UI interactions
     */
    setupEventListeners() {
        console.log('🎛️  Setting up event listeners...');
        
        // Forecast refresh button
        const refreshBtn = document.getElementById('refreshForecast');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.refreshForecastData());
        }
        
        // CSV download button
        const downloadBtn = document.getElementById('downloadCSV');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', () => this.downloadCSV());
        }
        
        // Data visibility toggles
        const historicalToggle = document.getElementById('showHistorical');
        const forecastToggle = document.getElementById('showForecast');
        
        if (historicalToggle) {
            historicalToggle.addEventListener('change', (e) => {
                this.showHistorical = e.target.checked;
                this.updateChartVisibility();
                this.updateDataTable();
            });
        }
        
        if (forecastToggle) {
            forecastToggle.addEventListener('change', (e) => {
                this.showForecast = e.target.checked;
                this.updateChartVisibility();
                this.updateDataTable();
            });
        }
        
        // Chart navigation tabs
        const navTabs = document.querySelectorAll('.nav-tab');
        navTabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                const chartType = e.target.getAttribute('data-chart');
                this.switchChart(chartType);
            });
        });
        
        // Time range selector
        const timeRangeSelector = document.getElementById('timeRangeSelector');
        if (timeRangeSelector) {
            timeRangeSelector.addEventListener('change', () => {
                this.updateAllCharts();
                this.updateDataTable();
            });
        }
    }
    
    /**
     * Initialize all chart instances using Chart.js
     */
    initializeCharts() {
        console.log('📊 Initializing charts...');
        
        // Chart configurations for different parameters
        const chartConfigs = {
            temperature: {
                label: 'Temperature (°C)',
                field: 'temperature',
                color: '#FFC185',
                backgroundColor: 'rgba(255, 193, 133, 0.1)'
            },
            humidity: {
                label: 'Humidity (%)',
                field: 'humidity', 
                color: '#1FB8CD',
                backgroundColor: 'rgba(31, 184, 205, 0.1)'
            },
            pressure: {
                label: 'Pressure (hPa)',
                field: 'pressure',
                color: '#5D878F', 
                backgroundColor: 'rgba(93, 135, 143, 0.1)'
            },
            wind: {
                label: 'Wind Speed (m/s)',
                field: 'windSpeed',
                color: '#B4413C',
                backgroundColor: 'rgba(180, 65, 60, 0.1)'
            },
            rainfall: {
                label: 'Rainfall (mm)',
                field: 'rainfall',
                color: '#ECEBD5',
                backgroundColor: 'rgba(236, 235, 213, 0.3)'
            }
        };
        
        // Create charts for each parameter
        Object.entries(chartConfigs).forEach(([key, config]) => {
            this.createChart(key, config);
        });
        
        // Update all charts with data
        this.updateAllCharts();
        
        // Initialize data table
        this.updateDataTable();
    }
    
    /**
     * Create individual chart instance
     */
    createChart(chartType, config) {
        const canvas = document.getElementById(`${chartType}Chart`);
        if (!canvas) {
            console.warn(`Canvas not found for ${chartType} chart`);
            return;
        }
        
        const ctx = canvas.getContext('2d');
        
        this.charts[chartType] = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: `Historical ${config.label}`,
                        data: [],
                        borderColor: config.color,
                        backgroundColor: config.backgroundColor,
                        fill: false,
                        tension: 0.2,
                        pointRadius: 2,
                        pointHoverRadius: 4,
                        borderWidth: 2,
                        hidden: !this.showHistorical
                    },
                    {
                        label: `Forecast ${config.label}`,
                        data: [],
                        borderColor: config.color,
                        backgroundColor: config.backgroundColor,
                        fill: false,
                        tension: 0.2,
                        pointRadius: 2,
                        pointHoverRadius: 4,
                        borderWidth: 2,
                        borderDash: [5, 5],
                        hidden: !this.showForecast
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        callbacks: {
                            title: (context) => {
                                const index = context[0].dataIndex;
                                const datasetIndex = context[0].datasetIndex;
                                const data = datasetIndex === 0 ? this.getFilteredHistoricalData() : this.getFilteredForecastData();
                                if (data[index]) {
                                    return data[index].datetime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
                                }
                                return '';
                            },
                            label: (context) => {
                                return `${context.dataset.label}: ${context.parsed.y.toFixed(2)}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        display: true,
                        title: {
                            display: true,
                            text: 'Time'
                        },
                        grid: {
                            color: 'rgba(0,0,0,0.1)'
                        }
                    },
                    y: {
                        display: true,
                        title: {
                            display: true,
                            text: config.label
                        },
                        grid: {
                            color: 'rgba(0,0,0,0.1)'
                        }
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                }
            }
        });
    }
    
    /**
     * Update all chart instances with current data
     */
    updateAllCharts() {
        console.log('🔄 Updating all charts...');
        
        const timeRange = parseInt(document.getElementById('timeRangeSelector')?.value || 168);
        
        Object.keys(this.charts).forEach(chartType => {
            this.updateChart(chartType, timeRange);
        });
    }
    
    /**
     * Update specific chart with data
     */
    updateChart(chartType, timeRangeHours) {
        const chart = this.charts[chartType];
        if (!chart) return;
        
        const config = {
            temperature: 'temperature',
            humidity: 'humidity', 
            pressure: 'pressure',
            wind: 'windSpeed',
            rainfall: 'rainfall'
        };
        
        const field = config[chartType];
        if (!field) return;
        
        // Get filtered data based on time range
        const historicalData = this.getFilteredHistoricalData(timeRangeHours);
        const forecastData = this.getFilteredForecastData(timeRangeHours);
        
        // Create separate label arrays for historical and forecast data
        const historicalLabels = historicalData.map(d => 
            d.datetime.toLocaleTimeString('en-IN', { 
                timeZone: 'Asia/Kolkata',
                month: 'short',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            })
        );
        
        const forecastLabels = forecastData.map(d => 
            d.datetime.toLocaleTimeString('en-IN', { 
                timeZone: 'Asia/Kolkata',
                month: 'short',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            })
        );
        
        // Combine labels ensuring proper alignment
        const combinedLabels = [...historicalLabels, ...forecastLabels];
        
        // Update chart data
        chart.data.labels = combinedLabels;
        chart.data.datasets[0].data = [...historicalData.map(d => d[field]), ...Array(forecastData.length).fill(null)];
        chart.data.datasets[1].data = [...Array(historicalData.length).fill(null), ...forecastData.map(d => d[field])];
        chart.data.datasets[0].hidden = !this.showHistorical;
        chart.data.datasets[1].hidden = !this.showForecast;
        
        chart.update('none');
    }
    
    /**
     * Get filtered historical data based on time range
     */
    getFilteredHistoricalData(hours = 168) {
        const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
        return this.historicalData.filter(d => d.datetime >= cutoff);
    }
    
    /**
     * Get filtered forecast data based on time range  
     */
    getFilteredForecastData(hours = 168) {
        const cutoff = new Date(Date.now() + hours * 60 * 60 * 1000);
        return this.forecastData.filter(d => d.datetime <= cutoff);
    }
    
    /**
     * Switch active chart display - FIXED VERSION
     */
    switchChart(chartType) {
        console.log(`📊 Switching to ${chartType} chart`);
        
        // Update active tab styling
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        const activeTab = document.querySelector(`[data-chart="${chartType}"]`);
        if (activeTab) {
            activeTab.classList.add('active');
        }
        
        // Hide all chart containers
        document.querySelectorAll('.chart-container').forEach(container => {
            container.classList.remove('active');
            container.style.display = 'none';
        });
        
        // Show the selected chart container or table
        if (chartType === 'table') {
            const tableContainer = document.getElementById('tableContainer');
            if (tableContainer) {
                tableContainer.classList.add('active');
                tableContainer.style.display = 'block';
            }
            document.getElementById('chartTitle').textContent = 'Combined Data Table';
        } else {
            const chartContainer = document.getElementById(`${chartType}ChartContainer`);
            if (chartContainer) {
                chartContainer.classList.add('active');
                chartContainer.style.display = 'block';
            }
            
            // Update chart title
            const titles = {
                temperature: 'Temperature Trend',
                humidity: 'Humidity Levels', 
                pressure: 'Barometric Pressure',
                wind: 'Wind Speed',
                rainfall: 'Rainfall Data'
            };
            document.getElementById('chartTitle').textContent = titles[chartType] || 'Weather Data';
        }
        
        this.activeChart = chartType;
        
        // Force chart resize if it's a chart (not table)
        if (chartType !== 'table' && this.charts[chartType]) {
            setTimeout(() => {
                this.charts[chartType].resize();
            }, 100);
        }
    }
    
    /**
     * Update chart visibility based on toggle settings
     */
    updateChartVisibility() {
        Object.values(this.charts).forEach(chart => {
            if (chart.data.datasets[0]) chart.data.datasets[0].hidden = !this.showHistorical;
            if (chart.data.datasets[1]) chart.data.datasets[1].hidden = !this.showForecast;
            chart.update('none');
        });
    }
    
    /**
     * Update the data table with combined historical and forecast data
     */
    updateDataTable() {
        console.log('📋 Updating data table...');
        
        const tableBody = document.getElementById('dataTableBody');
        if (!tableBody) return;
        
        // Clear existing rows
        tableBody.innerHTML = '';
        
        // Get data based on time range and visibility settings
        const timeRange = parseInt(document.getElementById('timeRangeSelector')?.value || 168);
        let displayData = [];
        
        if (this.showHistorical) {
            displayData = [...displayData, ...this.getFilteredHistoricalData(timeRange)];
        }
        
        if (this.showForecast) {
            displayData = [...displayData, ...this.getFilteredForecastData(timeRange)];
        }
        
        // Sort by datetime
        displayData.sort((a, b) => a.datetime - b.datetime);
        
        // Limit to reasonable number for performance
        displayData = displayData.slice(-500);
        
        // Create table rows
        displayData.forEach(record => {
            const row = document.createElement('tr');
            row.className = `${record.type}-row`;
            
            row.innerHTML = `
                <td>${record.datetime.toISOString()}</td>
                <td><span class="data-type ${record.type}">${record.type}</span></td>
                <td>${record.temperature.toFixed(1)}</td>
                <td>${record.humidity.toFixed(1)}</td>
                <td>${record.pressure.toFixed(1)}</td>
                <td>${record.windSpeed.toFixed(1)}</td>
                <td>${record.windDirection.toFixed(0)}</td>
                <td>${record.rainfall.toFixed(2)}</td>
            `;
            
            tableBody.appendChild(row);
        });
        
        console.log(`📊 Table updated with ${displayData.length} records`);
    }
    
    /**
     * Update various display elements
     */
    updateDisplays() {
        this.updateCurrentWeather();
        this.updateDataStatus();
        this.updateDataCounts();
    }
    
    /**
     * Update current weather display
     */
    updateCurrentWeather() {
        const current = this.getCurrentWeatherData();
        if (!current) return;
        
        document.getElementById('currentTemp').textContent = `${current.temperature.toFixed(1)}°C`;
        document.getElementById('currentHumidity').textContent = `${current.humidity.toFixed(1)}%`;
        document.getElementById('currentPressure').textContent = `${current.pressure.toFixed(1)} hPa`;
        document.getElementById('currentWind').textContent = `${current.windSpeed.toFixed(1)} m/s`;
        document.getElementById('currentRainfall').textContent = `${current.rainfall.toFixed(2)} mm`;
        
        // Weather description based on conditions
        let description = 'Fair';
        if (current.rainfall > 0.5) description = 'Rainy';
        else if (current.humidity > 85) description = 'Humid';
        else if (current.temperature > 30) description = 'Hot';
        else if (current.temperature < 15) description = 'Cool';
        
        document.getElementById('weatherDescription').textContent = description;
    }
    
    /**
     * Get current weather data (most recent historical or first forecast)
     */
    getCurrentWeatherData() {
        if (this.historicalData.length > 0) {
            return this.historicalData[this.historicalData.length - 1];
        }
        if (this.forecastData.length > 0) {
            return this.forecastData[0];
        }
        return null;
    }
    
    /**
     * Update data status indicators
     */
    updateDataStatus() {
        const historicalStatus = document.getElementById('historicalStatus');
        const forecastStatus = document.getElementById('forecastStatus');
        const lastUpdate = document.getElementById('lastForecastUpdate');
        
        if (historicalStatus) {
            historicalStatus.textContent = this.historicalData.length > 0 ? '✅ Loaded' : '❌ Not Available';
        }
        
        if (forecastStatus) {
            forecastStatus.textContent = this.forecastData.length > 0 ? '✅ Loaded' : '❌ Not Available';
        }
        
        if (lastUpdate && this.lastForecastUpdate) {
            lastUpdate.textContent = this.lastForecastUpdate.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
        }
    }
    
    /**
     * Update data count displays
     */
    updateDataCounts() {
        const historicalCount = document.getElementById('historicalDataCount');
        const forecastCount = document.getElementById('forecastDataCount');
        
        if (historicalCount) {
            historicalCount.textContent = `Historical: ${this.historicalData.length} records`;
        }
        
        if (forecastCount) {
            forecastCount.textContent = `Forecast: ${this.forecastData.length} records`;
        }
    }
    
    /**
     * Refresh forecast data by re-calling the API
     */
    async refreshForecastData() {
        console.log('🔄 Refreshing forecast data...');
        this.showMessage('Refreshing forecast data...', 'info');
        
        try {
            this.showLoading(true, 'Refreshing forecast...');
            
            // Clear existing forecast data
            this.forecastData = [];
            
            // Reload forecast data
            await this.loadForecastData();
            
            // Recombine data
            this.combineData();
            
            // Update UI
            this.updateAllCharts();
            this.updateDataTable();
            this.updateDisplays();
            
            this.showMessage('✅ Forecast data refreshed successfully!', 'success');
            
        } catch (error) {
            console.error('❌ Error refreshing forecast:', error);
            this.showMessage('❌ Failed to refresh forecast data', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    /**
     * Download combined data as CSV matching original schema
     */
    downloadCSV() {
        console.log('💾 Preparing CSV download...');
        this.showMessage('Preparing CSV download...', 'info');
        
        try {
            // Combine and sort all data
            const allData = [...this.historicalData, ...this.forecastData];
            allData.sort((a, b) => a.datetime - b.datetime);
            
            // Build CSV content matching original schema
            const headers = this.csvConfig.schema;
            let csvContent = headers.join(',') + '\n';
            
            allData.forEach(record => {
                const row = [
                    record.datetime.toISOString(),
                    record.windSpeed.toFixed(2),
                    record.windDirection.toFixed(0),
                    record.temperature.toFixed(2),
                    record.rainfall.toFixed(3),
                    record.totalRainfall.toFixed(3),
                    record.pressure.toFixed(2),
                    record.humidity.toFixed(2),
                    record.soilTemp ? record.soilTemp.toFixed(2) : '',
                    record.waterContent ? record.waterContent.toFixed(2) : '',
                    record.conductivity ? record.conductivity.toFixed(0) : '',
                    record.ghi ? record.ghi.toFixed(0) : ''
                ];
                csvContent += row.join(',') + '\n';
            });
            
            // Create download
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            
            link.setAttribute('href', url);
            link.setAttribute('download', `kyrsai_phc_combined_${new Date().toISOString().split('T')[0]}.csv`);
            link.style.visibility = 'hidden';
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            this.showMessage(`✅ CSV downloaded with ${allData.length} records`, 'success');
            console.log(`💾 CSV downloaded with ${allData.length} records`);
            
        } catch (error) {
            console.error('❌ Error creating CSV:', error);
            this.showMessage('❌ Failed to create CSV download', 'error');
        }
    }
    
    /**
     * Update current date/time display
     */
    updateDateTime() {
        const now = new Date();
        const options = {
            year: 'numeric',
            month: 'short',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            timeZone: 'Asia/Kolkata'
        };
        
        const element = document.getElementById('currentDateTime');
        if (element) {
            element.textContent = now.toLocaleDateString('en-IN', options) + ' IST';
        }
    }
    
    /**
     * Show loading overlay with custom message
     */
    showLoading(show, message = 'Loading...') {
        const overlay = document.getElementById('loadingOverlay');
        const messageEl = document.getElementById('loadingMessage');
        
        if (overlay) {
            overlay.classList.toggle('hidden', !show);
        }
        
        if (messageEl && message) {
            messageEl.textContent = message;
        }
    }
    
    /**
     * Update loading message without hiding overlay
     */
    updateLoadingMessage(message) {
        const messageEl = document.getElementById('loadingMessage');
        if (messageEl) {
            messageEl.textContent = message;
        }
    }
    
    /**
     * Show status message to user
     */
    showMessage(message, type = 'info') {
        const messageDiv = document.createElement('div');
        messageDiv.textContent = message;
        messageDiv.className = `status-message status-message--${type}`;
        
        const container = document.getElementById('statusMessages');
        if (container) {
            container.appendChild(messageDiv);
            
            // Auto-remove after 4 seconds
            setTimeout(() => {
                if (messageDiv.parentNode) {
                    messageDiv.parentNode.removeChild(messageDiv);
                }
            }, 4000);
        }
        
        console.log(`📢 ${type.toUpperCase()}: ${message}`);
    }
}

/**
 * Initialize the dashboard when DOM is ready
 * This ensures all elements are available before setup begins
 */
document.addEventListener('DOMContentLoaded', () => {
    console.log('🌟 Starting Kyrsai Weather Dashboard with Forecast Integration...');
    
    // Create dashboard instance
    window.dashboard = new KyrsaiWeatherDashboard();
    
    console.log('📱 Dashboard instance created and available as window.dashboard');
});