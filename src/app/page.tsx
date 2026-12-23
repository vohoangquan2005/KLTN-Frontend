import MapView from "@/src/component/Map/MapView";

export default function Home() {
    return (
        <main
            style={{
                width: "100%",
                height: "100vh",
                overflow: "hidden",
            }}
        >
            <MapView />
        </main>
    );
}
