<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="description" content="Discover sports programs and start your child's journey with Kids Pro Sports Academy.">
        <meta name="theme-color" content="#102a24">
        <title>{{ config('app.name', 'Kids Pro Sports Academy') }}</title>
        <link rel="icon" type="image/svg+xml" href="{{ asset('favicon.svg') }}">
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.js'])
    </head>
    <body>
        <div id="root"></div>
    </body>
</html>
