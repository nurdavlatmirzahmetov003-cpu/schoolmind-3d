package com.kazakhgames.cityrider3d.modes;

public enum GameMode {
    FREE_ROAM("Еркін қала", "Қалада еркін аралаңыз"),
    RACE("Жарыс", "Чекпоинттерден өтіңіз"),
    DRIFT("Дрифт", "Максималды ұпай жинаңыз"),
    POLICE_CHASE("Полиция қуу", "Полициядан қашыңыз!"),
    TAXI_DELIVERY("Такси", "Жолаушыларды жеткізіңіз"),
    MISSION("Тапсырма", "Міндеттемені орындаңыз");

    private final String title;
    private final String description;

    GameMode(String title, String description){
        this.title = title;
        this.description = description;
    }

    public String getTitle(){ return title; }
    public String getDescription(){ return description; }
}