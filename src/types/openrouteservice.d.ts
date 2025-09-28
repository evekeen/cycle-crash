declare module 'openrouteservice-js' {
    export default class Openrouteservice {
        static Directions: {
            new (options: { api_key: string }): {
                calculate(options: any): Promise<any>;
            };
        };
    }
}