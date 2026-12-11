
import React, { useState, useEffect } from "react";

import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Image,
    StyleSheet,
    ScrollView,
    ActivityIndicator,
    Keyboard,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { theme } from "../theme";

import {
    MagnifyingGlassIcon,
    CalendarDaysIcon,
} from "react-native-heroicons/outline";

import { MapPinIcon } from "react-native-heroicons/solid";

// ==========================================
// OPENWEATHERMAP API CONFIGURATION
// ==========================================

const API_KEY =
    process.env.EXPO_PUBLIC_OPENWEATHER_API_KEY || "";

const API_URL = (
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    "https://api.openweathermap.org/data/2.5/"
).replace(/\/+$/, "");

const GEO_URL = "https://api.openweathermap.org/geo/1.0";

// ==========================================
// WEATHER IMAGE MAPPING
// ==========================================

const getWeatherImage = (condition) => {
    const value = condition?.toLowerCase() || "";

    if (value.includes("thunderstorm")) {
        return require("../assets/images/heavyrain.png");
    }

    if (value.includes("rain") || value.includes("drizzle")) {
        return require("../assets/images/heavyrain.png");
    }

    if (value.includes("snow")) {
        return require("../assets/images/cloud.png");
    }

    if (
        value.includes("mist") ||
        value.includes("fog") ||
        value.includes("haze") ||
        value.includes("smoke")
    ) {
        return require("../assets/images/mist.png");
    }

    if (value.includes("cloud")) {
        return require("../assets/images/partlycloudy.png");
    }

    if (value.includes("clear")) {
        return require("../assets/images/sun.png");
    }

    return require("../assets/images/cloud.png");
};

// ==========================================
// TIME FORMATTER
// ==========================================

const formatTime = (unixTime, timezone) => {
    if (!unixTime) return "--:--";

    const date = new Date((unixTime + timezone) * 1000);

    return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "UTC",
    });
};
// Add date
const formatCurrentDate = (weather) => {
    if (!weather) return "";

    const date = new Date(
        (weather.dt + weather.timezone) * 1000
    );

    return date.toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
    });
};
// ==========================================
// DATE FORMATTER
// ==========================================

const getDayName = (dateString) => {
    return new Date(dateString + "T12:00:00").toLocaleDateString(
        "en-US",
        { weekday: "long" }
    );
};

// ==========================================
// HOME SCREEN
// ==========================================

export default function HomeScreen() {

    // ======================================
    // SEARCH STATES
    // ======================================

    // Selected weather city
    const [city, setCity] = useState("Badulla");

    // Text currently entered in search bar
    const [searchQuery, setSearchQuery] = useState("");

    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [searchLoading, setSearchLoading] = useState(false);

    // ======================================
    // WEATHER STATES
    // ======================================

    const [weather, setWeather] = useState(null);
    const [forecast, setForecast] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // ======================================
    // FETCH WEATHER USING COORDINATES
    // ======================================

    const getWeatherByCoordinates = async (
        latitude,
        longitude,
        cityName
    ) => {

        if (!API_KEY) {
            setError("OpenWeatherMap API key is missing.");
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");

        try {

            const currentURL =
                `${API_URL}/weather?lat=${latitude}&lon=${longitude}&appid=${API_KEY}&units=metric`;

            const forecastURL =
                `${API_URL}/forecast?lat=${latitude}&lon=${longitude}&appid=${API_KEY}&units=metric`;

            const [currentResponse, forecastResponse] = await Promise.all([
                fetch(currentURL),
                fetch(forecastURL),
            ]);

            const currentData = await currentResponse.json();
            const forecastData = await forecastResponse.json();

            if (!currentResponse.ok) {
                throw new Error(
                    currentData.message || "Unable to fetch weather."
                );
            }

            if (!forecastResponse.ok) {
                throw new Error(
                    forecastData.message || "Unable to fetch forecast."
                );
            }

            setWeather(currentData);
            setCity(currentData.name || cityName);

            // Group forecast entries by local calendar day
            const groupedForecast = {};

            forecastData.list.forEach((item) => {

                const localDate = new Date(
                    (item.dt + forecastData.city.timezone) * 1000
                ).toISOString().slice(0, 10);

                if (!groupedForecast[localDate]) {
                    groupedForecast[localDate] = [];
                }

                groupedForecast[localDate].push(item);
            });

            const today = new Date(
                (currentData.dt + currentData.timezone) * 1000
            ).toISOString().slice(0, 10);

            const dailyForecast = Object.entries(groupedForecast)
                .filter(([date]) => date !== today)
                .slice(0, 5)
                .map(([date, items]) => {

                    // Select forecast closest to 12 noon
                    const selectedItem = items.reduce((previous, current) => {

                        const previousHour = new Date(
                            (previous.dt + forecastData.city.timezone) * 1000
                        ).getUTCHours();

                        const currentHour = new Date(
                            (current.dt + forecastData.city.timezone) * 1000
                        ).getUTCHours();

                        return Math.abs(currentHour - 12) <
                            Math.abs(previousHour - 12)
                            ? current
                            : previous;

                    });

                    const temperatures = items.map(
                        (item) => item.main.temp
                    );

                    const dailyRainfall = items.reduce(
                        (total, item) =>
                            total + (item.rain?.["3h"] || 0),
                        0
                    );

                    return {
                        date,
                        day: getDayName(date),
                        temp: selectedItem.main.temp,
                        min: Math.min(...temperatures),
                        max: Math.max(...temperatures),
                        condition: selectedItem.weather[0].main,
                        rain: dailyRainfall,
                    };
                });

            setForecast(dailyForecast);

        } catch (err) {

            console.log("Weather API error:", err);
            setError(err.message || "Unable to load weather.");

        } finally {
            setLoading(false);
        }
    };

    // ======================================
    // FETCH WEATHER BY CITY NAME
    // ======================================

    const getWeatherByCity = async (cityName) => {

        const searchCity = cityName.trim();

        if (!searchCity) return;

        if (!API_KEY) {
            setError("OpenWeatherMap API key is missing.");
            return;
        }

        Keyboard.dismiss();

        setShowSuggestions(false);
        setSuggestions([]);

        setLoading(true);
        setError("");

        try {

            const url =
                `${GEO_URL}/direct?q=${encodeURIComponent(searchCity)}&limit=1&appid=${API_KEY}`;

            const response = await fetch(url);
            const data = await response.json();

            if (!response.ok || data.length === 0) {
                throw new Error("City not found. Please try another city.");
            }

            const selectedCity = data[0];

            await getWeatherByCoordinates(
                selectedCity.lat,
                selectedCity.lon,
                selectedCity.name
            );

        } catch (err) {

            console.log("City search error:", err);
            setError(err.message || "Unable to find city.");
            setLoading(false);

        }
    };

    // ======================================
    // CITY AUTOCOMPLETE SUGGESTIONS
    // ======================================

    useEffect(() => {

        // Do not search when suggestions are closed
        if (!showSuggestions || searchQuery.trim().length < 2) {
            setSuggestions([]);
            setSearchLoading(false);
            return;
        }

        if (!API_KEY) return;

        let isActive = true;

        const timer = setTimeout(async () => {

            try {

                setSearchLoading(true);

                const url =
                    `${GEO_URL}/direct?q=${encodeURIComponent(searchQuery.trim())}&limit=5&appid=${API_KEY}`;

                const response = await fetch(url);
                const data = await response.json();

                if (isActive && response.ok) {
                    setSuggestions(data);
                }

            } catch (err) {

                console.log("Suggestion error:", err);

            } finally {

                if (isActive) {
                    setSearchLoading(false);
                }

            }

        }, 400);

        return () => {
            isActive = false;
            clearTimeout(timer);
        };

    }, [searchQuery, showSuggestions]);

    // ======================================
    // SELECT CITY SUGGESTION
    // ======================================

    const handleLocation = (location) => {

        // Update search input
        setSearchQuery(location.name);

        // Close suggestion list immediately
        setShowSuggestions(false);

        // Clear suggestions
        setSuggestions([]);

        // Close keyboard
        Keyboard.dismiss();

        // Load selected city's weather
        getWeatherByCoordinates(
            location.lat,
            location.lon,
            location.name
        );
    };

    // ======================================
    // INITIAL WEATHER - BADULLA
    // ======================================

    useEffect(() => {
        getWeatherByCity("Badulla");
    }, []);

    // ======================================
    // WEATHER VALUES
    // ======================================

    const temperature = weather
        ? Math.round(weather.main.temp)
        : "--";

    const condition = weather
        ? weather.weather[0].description
        : "Loading weather...";

    const windSpeed = weather
        ? (weather.wind.speed * 3.6).toFixed(1)
        : "--";

    const humidity = weather
        ? weather.main.humidity
        : "--";

    const sunrise = weather
        ? formatTime(weather.sys.sunrise, weather.timezone)
        : "--:--";

    const rainfall = weather
        ? (
            weather.rain?.["1h"] ??
            weather.rain?.["3h"] ??
            0
        ).toFixed(1)
        : "--";

    const locationName = weather?.name || city || "Badulla";
    const country = weather?.sys?.country || "";

    // ======================================
    // USER INTERFACE
    // ======================================

    return (

        <View style={styles.container}>

            <StatusBar style="light" />

            {/* BACKGROUND IMAGE */}

            <Image
                source={require("../assets/images/bg.png")}
                blurRadius={70}
                resizeMode="cover"
                style={styles.background}
                pointerEvents="none"
            />

            <SafeAreaView style={styles.safeArea}>

                {/* SEARCH SECTION */}

                <View style={styles.searchContainer}>

                    <View style={styles.searchBar}>

                        <TextInput
                            placeholder="Search City"
                            placeholderTextColor="lightgray"
                            style={styles.input}
                            value={searchQuery}
                            onChangeText={(value) => {
                                setSearchQuery(value);
                                setShowSuggestions(true);
                            }}
                            onFocus={() => {
                                setShowSuggestions(true);
                            }}
                            onSubmitEditing={() => {
                                getWeatherByCity(searchQuery);
                            }}
                            returnKeyType="search"
                            autoCorrect={false}
                        />

                        <TouchableOpacity
                            onPress={() => {
                                getWeatherByCity(searchQuery);
                            }}
                            style={styles.searchButton}
                        >

                            {searchLoading ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <MagnifyingGlassIcon
                                    size={25}
                                    color="white"
                                />
                            )}

                        </TouchableOpacity>

                    </View>

                    {/* CITY SUGGESTIONS OVERLAY */}

                    {showSuggestions && searchQuery.trim().length >= 2 && (

                        <View style={styles.locationList}>

                            {suggestions.length > 0 ? (

                                <ScrollView
                                    keyboardShouldPersistTaps="handled"
                                    nestedScrollEnabled
                                >

                                    {suggestions.map((location, index) => (

                                        <TouchableOpacity
                                            key={`${location.lat}-${location.lon}-${index}`}
                                            onPress={() => handleLocation(location)}
                                            style={[
                                                styles.locationItem,
                                                index !== suggestions.length - 1 &&
                                                styles.locationBorder,
                                            ]}
                                        >

                                            <MapPinIcon
                                                size={20}
                                                color="gray"
                                            />

                                            <View style={styles.suggestionTextContainer}>

                                                <Text style={styles.locationText}>
                                                    {location.name}
                                                </Text>

                                                <Text style={styles.countrySuggestion}>
                                                    {[
                                                        location.state,
                                                        location.country
                                                    ].filter(Boolean).join(", ")}
                                                </Text>

                                            </View>

                                        </TouchableOpacity>

                                    ))}

                                </ScrollView>

                            ) : (

                                <Text style={styles.noSuggestion}>
                                    {searchLoading
                                        ? "Searching cities..."
                                        : "No matching cities found"}
                                </Text>

                            )}

                        </View>

                    )}

                </View>

                {/* ERROR MESSAGE */}

                {error !== "" && (

                    <Text style={styles.errorText}>
                        {error}
                    </Text>

                )}

                {/* LOADING INDICATOR */}

                {loading && (

                    <View style={styles.loadingContainer}>

                        <ActivityIndicator
                            size="large"
                            color="white"
                        />

                        <Text style={styles.loadingText}>
                            Loading weather...
                        </Text>

                    </View>

                )}

                {/* FORECAST SECTION */}

                {weather && !loading && (

                    <View style={styles.forecastContainer}>

                        {/* LOCATION */}

                        <View className="items-center">
                            <Text className="text-white text-center text-3xl font-bold">
                                {locationName},
                                <Text className="text-lg font-semibold text-gray-300">
                                    {" "}{country}
                                </Text>
                            </Text>

                            <Text className="text-gray-300 text-base mt-1">
                                {formatCurrentDate(weather)}
                            </Text>
                        </View>

                        {/* WEATHER IMAGE */}

                        <View className="flex-row justify-center">

                            <Image
                                source={getWeatherImage(
                                    weather.weather[0].main
                                )}
                                className="w-52 h-52"
                                resizeMode="contain"
                            />

                        </View>

                        {/* TEMPERATURE AND DESCRIPTION */}

                        <View className="space-y-2">

                            <Text className="text-center font-bold text-white text-6xl ml-5">
                                {temperature}°
                            </Text>

                            <Text className="text-center text-white text-xl tracking-widest">
                                {condition}
                            </Text>

                        </View>

                        {/* OTHER WEATHER INFORMATION */}

                        <View className="flex-row justify-between mx-4">

                            {/* WIND */}

                            <View className="flex-row items-center">

                                <Image
                                    source={require("../assets/images/wind.png")}
                                    className="h-7 w-7"
                                    resizeMode="contain"
                                />

                                <Text className="text-white font-semibold text-base ml-2">
                                    {windSpeed} km/h
                                </Text>

                            </View>

                            {/* HUMIDITY */}

                            <View className="flex-row items-center">

                                <Image
                                    source={require("../assets/images/drop.png")}
                                    className="h-7 w-7"
                                    resizeMode="contain"
                                />

                                <Text className="text-white font-semibold text-base ml-2">
                                    {humidity}%
                                </Text>

                            </View>

                            {/* SUNRISE */}

                            <View className="flex-row items-center">

                                <Image
                                    source={require("../assets/images/sun.png")}
                                    className="h-7 w-7"
                                    resizeMode="contain"
                                />

                                <Text className="text-white font-semibold text-base ml-2">
                                    {sunrise}
                                </Text>

                            </View>

                            {/* RAINFALL */}

                            <View className="flex-row items-center">

                                <Text className="text-white text-base">
                                    🌧️ {rainfall} mm
                                </Text>

                            </View>

                        </View>

                        {/* DAILY FORECAST */}

                        <View className="mb-2 space-y-3">

                            {/* FORECAST HEADING */}

                            <View className="flex-row items-center mb-7 mx-5 space-x-2">

                                <CalendarDaysIcon
                                    size={24}
                                    color="white"
                                />

                                <Text className="text-white text-base ml-2">
                                    Daily forecast
                                </Text>

                            </View>

                            {/* FORECAST CARDS */}

                            <ScrollView
                                horizontal
                                contentContainerStyle={{ paddingHorizontal: 15 }}
                                showsHorizontalScrollIndicator={false}
                            >

                                {forecast.map((day) => (

                                    <View
                                        key={day.date}
                                        className="flex justify-center items-center w-24 rounded-3xl py-3 space-y-1 mr-4"
                                        style={{
                                            backgroundColor: theme.bgWhite(0.15)
                                        }}
                                    >

                                        <Image
                                            source={getWeatherImage(day.condition)}
                                            className="h-11 w-11"
                                            resizeMode="contain"
                                        />

                                        <Text className="text-white">
                                            {day.day}
                                        </Text>

                                        <Text className="text-white text-xl font-semibold">
                                            {Math.round(day.temp)}°
                                        </Text>

                                        <Text className="text-gray-300 text-xs">
                                            {Math.round(day.min)}° / {Math.round(day.max)}°
                                        </Text>

                                        {day.rain > 0 && (

                                            <Text className="text-white text-xs">
                                                Rain: {day.rain.toFixed(1)} mm
                                            </Text>

                                        )}

                                    </View>

                                ))}

                            </ScrollView>

                        </View>

                    </View>

                )}

            </SafeAreaView>

        </View>

    );

}

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({

    container: {
        flex: 1,
        position: "relative",
        backgroundColor: "#003B3B",
    },

    background: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100%",
        height: "100%",
    },

    safeArea: {
        flex: 1,
    },

    // SEARCH SECTION

    searchContainer: {
        height: 60,
        marginHorizontal: 16,
        marginTop: 8,
        zIndex: 1000,
        elevation: 20,
        position: "relative",
    },

    searchBar: {
        height: 55,
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-end",
        borderRadius: 30,
        backgroundColor: theme.bgWhite(0.2),
    },

    input: {
        flex: 1,
        height: 55,
        paddingLeft: 24,
        color: "white",
        fontSize: 16,
    },

    searchButton: {
        backgroundColor: theme.bgWhite(0.3),
        borderRadius: 30,
        padding: 12,
        margin: 4,
        justifyContent: "center",
        alignItems: "center",
        minWidth: 47,
        minHeight: 47,
    },

    // LOCATION SUGGESTIONS

    locationList: {
        position: "absolute",
        top: 63,
        left: 0,
        right: 0,
        maxHeight: 350,
        backgroundColor: "white",
        borderRadius: 18,
        paddingHorizontal: 8,
        elevation: 15,
        zIndex: 1000,
        overflow: "hidden",
    },

    locationItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 12,
        paddingHorizontal: 12,
    },

    locationBorder: {
        borderBottomWidth: 1,
        borderBottomColor: "#D1D5DB",
    },

    suggestionTextContainer: {
        marginLeft: 10,
        flex: 1,
    },

    locationText: {
        color: "black",
        fontSize: 16,
        fontWeight: "600",
    },

    countrySuggestion: {
        color: "#6B7280",
        fontSize: 13,
        marginTop: 2,
    },

    noSuggestion: {
        color: "#6B7280",
        fontSize: 14,
        padding: 15,
        textAlign: "center",
    },

    // FORECAST SECTION

    forecastContainer: {
        flex: 1,
        marginHorizontal: 16,
        marginBottom: 8,
        justifyContent: "space-around",
        zIndex: 0,
    },

    loadingContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },

    loadingText: {
        color: "white",
        marginTop: 12,
        fontSize: 14,
    },

    errorText: {
        color: "#FFB4B4",
        textAlign: "center",
        marginTop: 15,
        marginHorizontal: 15,
        fontSize: 14,
    },

});
